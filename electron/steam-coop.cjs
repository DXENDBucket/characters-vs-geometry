const { SteamWorkerClient } = require("./steam-worker-client.cjs");
const { encodePackets, PacketReader, MAX_BYTES } = require("./steam-packets.cjs");

const PROTOCOL = "charset-coop-1";
const ACTIONS = new Set(["join", "room", "configure", "loadout", "ready", "start", "connect", "send", "disconnect", "leave"]);
const validId = value => typeof value === "string" && /^\d{17,20}$/.test(value);

class SteamCoop {
  lobby;
  owner;
  worker;
  pending = new Map();
  readers = new Map();
  outgoing = new Map();
  members = new Set();
  admitted = new Set();
  heard = new Map();
  rates = new Map();
  nextId = 0;
  packetId = 0;
  generation = 0;
  opening = false;
  disposed = false;
  constructor(steam, identity, emit, version, workerFactory = (event, failed) => new SteamWorkerClient(event, failed)) {
    this.steam = steam; this.self = identity.steamId; this.emit = emit; this.version = version; this.workerFactory = workerFactory;
    this.callbacks = [
      steam.callback.register(6, value => {
        const peer = String(value.remote);
        if (this.allowed(peer)) steam.networking.acceptP2PSession(BigInt(peer));
      }),
      steam.callback.register(7, value => {
        if (this.allowed(String(value.remote))) this.end("Steam P2P connection failed. Please rejoin the room.");
      })
    ];
    this.timer = setInterval(() => this.pump(), 8);
  }
  allowed(peer) {
    if (this.lobby && !this.members.has(peer)) this.members = new Set(this.lobby.getMembers().map(p => String(p.steamId64)));
    return Boolean(this.lobby && this.members.has(peer) && peer !== this.self && (this.owner === this.self || peer === this.owner));
  }
  refreshMembers() {
    if (!this.lobby) return;
    this.members = new Set(this.lobby.getMembers().map(p => String(p.steamId64)));
    if (String(this.lobby.getOwner().steamId64) !== this.owner || !this.members.has(this.owner) ||
        [...this.admitted].some(peer => !this.members.has(peer))) this.end("A player left the room");
  }
  enqueue(peer, value, immediate = false) {
    if (!this.allowed(peer)) throw Error("Steam peer is not in this room");
    const packets = encodePackets({ ...value, protocol: PROTOCOL, lobby: String(this.lobby.id) }, ++this.packetId);
    if (immediate) {
      for (const packet of packets) if (!this.steam.networking.sendP2PPacket(BigInt(peer), 2, packet)) throw Error("Steam send failed");
      return;
    }
    const queue = this.outgoing.get(peer) ?? { packets: [], bytes: 0 };
    const size = packets.reduce((n, p) => n + p.length, 0);
    if (queue.bytes + size > MAX_BYTES + 1024 * 1024) throw Error("Steam send queue is full");
    queue.packets.push(...packets); queue.bytes += size; this.outgoing.set(peer, queue);
  }
  pump() {
    try {
      const now = Date.now();
      if (this.lobby && (!this.checked || now - this.checked >= 500)) {
        this.checked = now; this.refreshMembers();
        if (this.lobby) {
          for (const peer of this.admitted) if (peer !== this.self && now - (this.heard.get(peer) ?? now) > 30000) {
            this.end("Steam connection timed out"); break;
          }
        }
        if (this.lobby && this.owner !== this.self && (!this.pingAt || now - this.pingAt >= 2000)) {
          this.pingAt = now; this.enqueue(this.owner, { type: "ping" });
        }
      }
      // Bound per-tick work; the simulation itself runs in the room worker.
      for (const [peer, queue] of this.outgoing) {
        for (let n = 0; n < 8 && queue.packets.length; n++) {
          const packet = queue.packets[0];
          if (!this.steam.networking.sendP2PPacket(BigInt(peer), 2, packet)) throw Error("Steam send failed");
          queue.packets.shift(); queue.bytes -= packet.length;
        }
        if (!queue.packets.length) this.outgoing.delete(peer);
      }
      for (let n = 0; n < 64; n++) {
        const size = this.steam.networking.isP2PPacketAvailable();
        if (!size) break;
        const packet = this.steam.networking.readP2PPacket(size);
        const peer = String(packet.steamId.steamId64);
        if (!this.allowed(peer)) continue;
        let reader = this.readers.get(peer);
        if (!reader) { reader = new PacketReader(String(this.lobby.id)); this.readers.set(peer, reader); }
        const message = reader.read(packet.data, now);
        if (message) this.receive(peer, message);
      }
      for (const reader of this.readers.values()) if (reader.partial && now - reader.partial.at > 30000) throw Error("Steam snapshot timed out");
    } catch (error) { this.end(error.message); }
  }
  receive(peer, message) {
    if (!message || message.protocol !== PROTOCOL || message.lobby !== String(this.lobby?.id)) return;
    this.heard.set(peer, Date.now());
    if (message.type === "ping" && this.owner === this.self) { this.enqueue(peer, { type: "pong" }); return; }
    if (message.type === "pong" && peer === this.owner) return;
    if (message.type === "ended" && peer === this.owner) { this.end(message.error || "Room closed", false); return; }
    if (message.type === "response" && peer === this.owner) {
      const pending = this.pending.get(message.id);
      if (!pending) return;
      clearTimeout(pending.timer); this.pending.delete(message.id);
      if (message.error) pending.reject(Error(message.error)); else pending.resolve(message.result);
      return;
    }
    if ((message.type === "battle" || message.type === "closed") && peer === this.owner) {
      this.emit(message); return;
    }
    if (message.type !== "request" || this.owner !== this.self || !Number.isSafeInteger(message.id) || !ACTIONS.has(message.action)) return;
    const now = Date.now(), previous = this.rates.get(peer);
    const rate = previous && now - previous.at < 1000 ? previous : { at: now, count: 0 };
    this.rates.set(peer, rate);
    if (++rate.count > 120 || JSON.stringify(message.data ?? {}).length > 256 * 1024) { this.end("Too many Steam room requests"); return; }
    const generation = this.generation;
    void this.dispatch(peer, message.action, message.data).then(result => {
      if (generation !== this.generation) return;
      this.enqueue(peer, { type: "response", id: message.id, result }, message.action === "leave");
      if (message.action === "leave") this.end("A player left the room");
    }).catch(error => {
      if (generation !== this.generation) return;
      try { this.enqueue(peer, { type: "response", id: message.id, error: error.message }); }
      catch { this.end("Steam send failed"); }
    });
  }
  async dispatch(peer, action, data) {
    if (!ACTIONS.has(action) || !this.worker || (peer !== this.self && !this.allowed(peer))) throw Error("Room is not available");
    const generation = this.generation;
    const result = await this.worker.request(peer, action, data);
    if (generation !== this.generation) throw Error("Room was replaced");
    if (action === "join") { this.admitted.add(peer); this.heard.set(peer, Date.now()); }
    if (action === "start") this.lobby?.setJoinable(false);
    return result;
  }
  rpc(action, data) {
    if (!this.lobby) return Promise.reject(Error("Room is closed"));
    if (this.owner === this.self) return this.dispatch(this.self, action, data);
    if (this.pending.size >= 128) return Promise.reject(Error("Too many pending requests"));
    return new Promise((resolve, reject) => {
      const id = ++this.nextId;
      const timer = setTimeout(() => { this.pending.delete(id); reject(Error("Steam room request timed out")); }, 30000);
      this.pending.set(id, { resolve, reject, timer });
      try { this.enqueue(this.owner, { type: "request", id, action, data }); }
      catch (error) { clearTimeout(timer); this.pending.delete(id); reject(error); }
    });
  }
  async request(action, data = {}) {
    if (this.disposed) throw Error("Steam multiplayer is closed");
    if (typeof action !== "string" || !data || typeof data !== "object" || JSON.stringify(data).length > 256 * 1024) throw Error("Invalid Steam request");
    if (action === "create" || action === "join") return this.enter(action, data);
    if (!ACTIONS.has(action)) throw Error("Unknown room action");
    if (action === "leave") {
      try { if (this.lobby) await this.rpc(action, data); } finally { this.end("Room closed"); }
      return {};
    }
    return this.rpc(action, data);
  }
  async enter(action, data) {
    if (this.opening || this.lobby) throw Error("Leave the current room first");
    if (action === "join" && !validId(data.code)) throw Error("Enter the full Steam room number");
    this.opening = true;
    const generation = this.generation;
    try {
      // Friends-only rooms are not published to the public lobby browser.
      const lobby = action === "create" ? await this.steam.matchmaking.createLobby(1, this.version.maxPlayers) :
        await this.steam.matchmaking.joinLobby(BigInt(data.code));
      if (this.disposed || generation !== this.generation) { lobby.leave(); throw Error("Room entry cancelled"); }
      this.lobby = lobby; this.owner = String(lobby.getOwner().steamId64);
      this.members = new Set(lobby.getMembers().map(p => String(p.steamId64)));
      if (action === "create") {
        if (this.owner !== this.self) throw Error("Steam lobby owner mismatch");
        if (!lobby.setData("protocol", PROTOCOL) || !lobby.setData("rules", this.version.hash) || !lobby.setData("owner", this.self)) throw Error("Could not configure Steam lobby");
        this.worker = this.workerFactory((peer, event) => {
          if (generation !== this.generation) return;
          try { if (peer === this.self) this.emit(event); else this.enqueue(peer, event); }
          catch (error) { this.end(error.message); }
        }, error => { if (generation === this.generation) this.end(error.message); });
        this.admitted.add(this.self);
        return await this.worker.request(this.self, "create", { code: String(lobby.id), profile: data.profile });
      }
      if (this.owner === this.self || lobby.getData("owner") !== this.owner || lobby.getData("protocol") !== PROTOCOL || lobby.getData("rules") !== this.version.hash) {
        throw Error("Room version mismatch or host unavailable. Use the same game build.");
      }
      this.admitted.add(this.owner); this.heard.set(this.owner, Date.now());
      return await this.rpc("join", { profile: data.profile });
    } catch (error) { if (generation === this.generation) this.end(error.message); throw error; }
    finally { this.opening = false; }
  }
  end(error, notify = true) {
    if (notify && this.lobby && this.owner === this.self) {
      for (const peer of this.members) if (peer !== this.self) {
        try { this.enqueue(peer, { type: "ended", error }, true); } catch { /* Member may already be offline. */ }
      }
    }
    this.generation++;
    this.worker?.close(); this.worker = undefined;
    this.lobby?.leave(); this.lobby = undefined; this.owner = undefined;
    for (const pending of this.pending.values()) { clearTimeout(pending.timer); pending.reject(Error(error)); }
    this.pending.clear(); this.readers.clear(); this.outgoing.clear(); this.members.clear(); this.admitted.clear(); this.heard.clear(); this.rates.clear();
    this.emit({ type: "ended", error });
  }
  close() {
    if (this.disposed) return;
    this.disposed = true; clearInterval(this.timer);
    for (const handle of this.callbacks) handle.disconnect();
    this.end("Room closed");
  }
}
module.exports = { SteamCoop };
