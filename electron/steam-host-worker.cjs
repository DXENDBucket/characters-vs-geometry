const { parentPort } = require("node:worker_threads");
const { randomBytes } = require("node:crypto");
const { CoopRoom } = require("./generated/coop-host.cjs");

let room;
let owner;
const actors = new Map();
const event = (peer, value) => parentPort.postMessage({ peer, event: value });

// Only the main process supplies peer IDs, after checking Steam lobby membership.
parentPort.on("message", ({ id, peer, action, data = {} }) => {
  try {
    let result;
    if (action === "create") {
      if (room) throw Error("Room already exists");
      room = new CoopRoom(data.code, data.profile); owner = peer; actors.set(peer, "host");
      result = { actorId: "host", token: "", state: room.state() };
    } else {
      if (!room || room.phase === "closed") throw Error("Room is closed");
      if (action === "join") {
        const actor = actors.get(peer) ?? room.join(data.profile);
        actors.set(peer, actor); result = { actorId: actor, token: "", state: room.state() };
      } else {
        const actor = actors.get(peer);
        if (!actor) throw Error("Join the room first");
        switch (action) {
          case "room": break;
          case "configure": room.configure(actor, data.levelId, data.difficulty); break;
          case "loadout": room.select(actor, data.cards); break;
          case "ready": room.ready(actor, data.ready); break;
          case "start":
            if (peer !== owner) throw Error("Only the host can start");
            room.start(actor, randomBytes(4).readUInt32LE()); break;
          case "connect":
            room.connect(actor, data.connection, {
              send: text => event(peer, { type: "battle", connection: data.connection, text }),
              close: () => event(peer, { type: "closed", connection: data.connection })
            }); break;
          case "send":
            if (typeof data.text !== "string" || data.text.length > 128 * 1024 || !room.receive(actor, data.connection, data.text)) {
              throw Error("Battle message rejected");
            }
            break;
          case "disconnect": room.disconnect(actor, data.connection); break;
          case "leave":
            room.close();
            for (const member of actors.keys()) event(member, { type: "ended", error: "A player left the room" });
            break;
          default: throw Error("Unknown room action");
        }
        result = room.state();
      }
    }
    parentPort.postMessage({ id, result });
  } catch (error) { parentPort.postMessage({ id, error: error.message }); }
});
