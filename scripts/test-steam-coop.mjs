import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequire } from "node:module";
import { setTimeout as delay } from "node:timers/promises";
import { createTypeScriptLoader } from "./helpers/load-typescript.mjs";
const require = createRequire(import.meta.url);
const { SteamCoop } = require("../electron/steam-coop.cjs");
const { encodePackets, PacketReader, MAX_BYTES } = require("../electron/steam-packets.cjs");
const version = require("../electron/generated/coop-version.json");
const load = createTypeScriptLoader({}, { crypto: globalThis.crypto });
const { SteamCoopClient } = load("src/multiplayer/steamCoopClient.ts");
const { BattleSyncClient } = load("src/game/battleSyncClient.ts");
const { createIndependentBattle } = load("src/game/independentBattle.ts");
const { battleChecksum } = load("src/game/battleChecksum.ts");
const profile = (name, cards = ["A", "B"]) => ({ name, completed: ["1-1"],
  policy: { version: 1, slotCount: 6, allowedCards: cards, reselectEnabled: false, pauseOnLocalModal: false } });
async function until(predicate, message = "condition", timeout = 10000) {
  const end = Date.now() + timeout;
  while (!predicate()) { if (Date.now() > end) throw Error(`Timed out: ${message}`); await delay(10); }
}

// Only Steam's lobby and packet delivery are faked; room simulation runs in real workers.
function network() {
  const peers = new Map(), lobbies = new Map(); let lobbyNumber = 109775240000000000n;
  const user = id => ({ steamId64: BigInt(id) });
  function api(id) {
    const peer = { packets: [], callbacks: new Map() }; peers.set(id, peer);
    function view(lobby) {
      return { id: lobby.id,
        getMembers: () => [...lobby.members].map(user), getOwner: () => user(lobby.owner),
        getData: key => lobby.data[key] ?? null, setData: (key, value) => { lobby.data[key] = value; return true; },
        setJoinable: value => { lobby.joinable = value; return true; },
        leave: () => { lobby.members.delete(id); if (lobby.owner === id) lobby.owner = [...lobby.members][0] ?? id; }
      };
    }
    return { callback: { register: (type, callback) => {
      peer.callbacks.set(type, callback); return { disconnect: () => peer.callbacks.delete(type) };
    } }, matchmaking: {
      createLobby: async (_type, max) => {
        const lobby = { id: ++lobbyNumber, owner: id, members: new Set([id]), data: {}, max, joinable: true };
        lobbies.set(String(lobby.id), lobby); return view(lobby);
      },
      joinLobby: async key => {
        const lobby = lobbies.get(String(key));
        if (!lobby || !lobby.joinable || lobby.members.size >= lobby.max) throw Error("Room full or closed");
        lobby.members.add(id); return view(lobby);
      }
    }, networking: {
      sendP2PPacket: (target, mode, data) => {
        assert.equal(mode, 2); assert(data.length <= 1024 * 1024);
        const other = peers.get(String(target)); if (!other) return false;
        other.packets.push({ data: Buffer.from(data), steamId: user(id), size: data.length }); return true;
      },
      isP2PPacketAvailable: () => peer.packets[0]?.size ?? 0,
      readP2PPacket: () => peer.packets.shift(), acceptP2PSession() {}
    } };
  }
  return { api, peers, lobbies };
}
function fixture(t, count = 2, overrideVersion) {
  const wire = network();
  const players = Array.from({ length: count }, (_, i) => {
    const id = String(76561199000000000n + BigInt(i)); const listeners = new Set(); const events = [];
    const service = new SteamCoop(wire.api(id), { steamId: id }, value => {
      events.push(value); for (const callback of [...listeners]) callback(value);
    }, i === 1 && overrideVersion ? overrideVersion : version);
    const bridge = { request: (action, data) => service.request(action, data), subscribe: callback => {
      listeners.add(callback); return () => listeners.delete(callback);
    } };
    return { id, service, bridge, events, client: new SteamCoopClient(bridge), listeners };
  });
  t.after(() => players.forEach(p => p.service.close()));
  return { players, wire };
}

test("Steam packets round-trip multi-megabyte Unicode snapshots and reject malformed fragments", () => {
  const message = { text: "快照".repeat(300000) }; const packets = encodePackets(message, 42);
  assert(packets.length > 2); const reader = new PacketReader(); let result;
  for (const packet of packets) result = reader.read(packet);
  assert.deepEqual(result, message); assert.equal(reader.partial, undefined);
  assert.throws(() => new PacketReader().read(packets[1]));
  const duplicate = new PacketReader(); duplicate.read(packets[0]); assert.throws(() => duplicate.read(packets[0]));
  const expired = new PacketReader(); expired.read(packets[0], 0); assert.throws(() => expired.read(packets[1], 30001));
  const oversized = Buffer.from(packets[0]); oversized.writeUInt32LE(MAX_BYTES + 1, 8);
  assert.throws(() => new PacketReader().read(oversized));
  const otherRoom = new PacketReader("123");
  assert.equal(otherRoom.read(packets[1]), undefined); assert.equal(otherRoom.partial, undefined);
});

test("Steam room binds identities, keeps local unlocks, and synchronizes two actual replicas", { timeout: 20000 }, async t => {
  const { players: [host, guest] } = fixture(t);
  const created = await host.client.request("create", { profile: profile("Host", ["A"]) });
  const joined = await guest.client.request("join", { code: created.state.code, profile: profile("Guest", ["B"]) });
  assert.equal(created.actorId, "host"); assert.equal(joined.actorId, "guest");
  await assert.rejects(guest.client.request("configure", { actorId: "host", levelId: "1-1", difficulty: 3 }), /host/);
  await assert.rejects(guest.client.request("loadout", { cards: ["A"] }), /locked/);
  await host.client.request("loadout", { cards: ["A"] }); await guest.client.request("loadout", { cards: ["B"] });
  await host.client.request("ready", { ready: true }); await guest.client.request("ready", { ready: true });
  await assert.rejects(guest.client.request("start", {}), /host/);
  await host.client.request("start", {});
  const replicas = [host, guest].map(player => {
    let runtime; const frames = []; let status = "opening";
    const client = new BattleSyncClient({
      restore: ({ replay }) => { runtime = createIndependentBattle(replay, { replica: true, checkpoint: replay.checkpoint }); },
      follow: (tick, commands) => runtime.session.followFrame(tick, commands, runtime.sessionRuntime),
      checksum: () => battleChecksum(runtime.snapshot(runtime.world.loadout.ids[0]))
    });
    const transport = player.client.transport()({
      open: () => { status = "open"; client.connect(message => transport.send(JSON.stringify(message))); },
      message: text => { frames.push(JSON.parse(text)); assert.notEqual(client.receiveText(text), "invalid"); },
      closed: () => { status = "closed"; }
    });
    t.after(() => { transport.close(); client.dispose(); });
    return { client, frames, get runtime() { return runtime; }, get status() { return status; } };
  });
  await until(() => replicas.every(p => p.runtime && p.frames.some(f => f.type === "frame")), "both replicas receive frames");
  let receipt;
  replicas[0].client.request({ type: "operation", operation: { type: "deploy", card: "A", cell: { lane: 3, column: 2 }, expected: null } }, r => receipt = r);
  await until(() => receipt, "deployment receipt"); assert.equal(receipt.result, "deployed");
  await until(() => replicas.every(p => p.runtime.world.towers.length === 1));
  const tower = replicas[1].runtime.world.towers[0]; assert.equal(tower.ownerId, "host");
  receipt = undefined;
  replicas[1].client.request({ type: "operation", operation: { type: "erase", target: { kind: "tower", id: tower.entityId } } }, r => receipt = r);
  await until(() => receipt, "ownership rejection"); assert.equal(receipt.result, "forbidden");
  await guest.client.request("leave", {}).catch(() => {});
  await until(() => replicas.every(p => p.status === "closed"), "both connections close");
  assert.equal(host.service.worker, undefined);
});

test("four Steam players can join; mismatched versions and stale connection IDs are rejected", { timeout: 15000 }, async t => {
  const { players } = fixture(t, 4); const host = players[0];
  const created = await host.client.request("create", { profile: profile("Host") });
  for (const player of players.slice(1)) await player.client.request("join", { code: created.state.code, profile: profile("Guest") });
  assert.equal((await host.client.request("room")).players.length, version.maxPlayers);
  for (const p of players) { await p.client.request("loadout", { cards: ["A"] }); await p.client.request("ready", { ready: true }); }
  await host.client.request("start");
  await host.client.request("connect", { connection: "old" });
  await host.client.request("connect", { connection: "new" });
  await host.client.request("disconnect", { connection: "old" });
  await assert.rejects(host.client.request("send", { connection: "old", text: "{}" }), /replaced/);
  assert(host.events.some(e => e.type === "battle" && e.connection === "new"));
});

test("different simulation builds cannot join and host departure never migrates authority", { timeout: 10000 }, async t => {
  const { players: [host, guest] } = fixture(t, 2, { ...version, hash: "different" });
  const created = await host.client.request("create", { profile: profile("Host") });
  await assert.rejects(guest.client.request("join", { code: created.state.code, profile: profile("Guest") }), /version mismatch/);
  assert.equal(guest.service.lobby, undefined);
  guest.service.version = version;
  await guest.client.request("join", { code: created.state.code, profile: profile("Guest") });
  host.service.close();
  await until(() => !guest.service.lobby, "host departure");
  assert.equal(guest.service.worker, undefined);
});

test("Steam renderer fences old subscriptions and buffers snapshots until open", async () => {
  let resolve; const callbacks = new Set(); const calls = [];
  const client = new SteamCoopClient({ request: (action, data) => {
    calls.push({ action, data }); return action === "connect" ? new Promise(r => resolve = r) : Promise.resolve({});
  }, subscribe: callback => { callbacks.add(callback); return () => callbacks.delete(callback); } });
  const events = [];
  const transport = client.transport()({ open: () => events.push("open"), message: text => events.push(text), closed: () => events.push("closed") });
  const connection = calls[0].data.connection;
  for (const cb of callbacks) cb({ type: "battle", connection: "stale", text: "ignored" });
  for (const cb of callbacks) cb({ type: "battle", connection, text: "snapshot" });
  assert.deepEqual(events, []); resolve({}); await delay(0);
  assert.deepEqual(events, ["open", "snapshot"]);
  transport.close(); assert.equal(callbacks.size, 0);
});
