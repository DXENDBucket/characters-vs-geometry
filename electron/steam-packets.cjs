// Reliable Steam P2P packets are limited to 1 MiB. Snapshots can be larger.
const CHUNK = 64 * 1024;
const MAX_BYTES = 34 * 1024 * 1024;
const MAGIC = 0x43535031;

function encodePackets(message, id) {
  const bytes = Buffer.from(JSON.stringify(message));
  if (bytes.length > MAX_BYTES) throw Error("Steam message too large");
  const packets = [];
  for (let offset = 0; offset < bytes.length; offset += CHUNK) {
    const body = bytes.subarray(offset, offset + CHUNK);
    const packet = Buffer.allocUnsafe(24 + body.length);
    packet.writeUInt32LE(MAGIC, 0); packet.writeUInt32LE(id >>> 0, 4);
    packet.writeUInt32LE(bytes.length, 8); packet.writeUInt32LE(offset, 12);
    packet.writeBigUInt64LE(BigInt(message.lobby ?? "0"), 16);
    body.copy(packet, 24); packets.push(packet);
  }
  return packets;
}

class PacketReader {
  partial;
  constructor(lobby = "0") { this.lobby = BigInt(lobby); }
  read(packet, now = Date.now()) {
    if (!Buffer.isBuffer(packet) || packet.length <= 24 || packet.length > CHUNK + 24 || packet.readUInt32LE(0) !== MAGIC) throw Error("Invalid Steam packet");
    if (packet.readBigUInt64LE(16) !== this.lobby) return undefined;
    const id = packet.readUInt32LE(4), length = packet.readUInt32LE(8), offset = packet.readUInt32LE(12);
    if (!length || length > MAX_BYTES || offset % CHUNK || offset + packet.length - 24 > length ||
        packet.length - 24 !== Math.min(CHUNK, length - offset)) throw Error("Invalid Steam fragment");
    if (offset === 0) {
      if (this.partial) throw Error("Incomplete Steam message");
      this.partial = { id, length, size: 0, parts: [], at: now };
    }
    const p = this.partial;
    if (!p || p.id !== id || p.length !== length || p.size !== offset || now - p.at > 30000) throw Error("Stale Steam fragment");
    p.parts.push(packet.subarray(24)); p.size += packet.length - 24;
    if (p.size !== p.length) return undefined;
    this.partial = undefined;
    return JSON.parse(Buffer.concat(p.parts, p.length).toString("utf8"));
  }
}
module.exports = { encodePackets, PacketReader, MAX_BYTES };
