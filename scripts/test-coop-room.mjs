import assert from "node:assert/strict";
import { test } from "node:test";
import { createTypeScriptLoader } from "./helpers/load-typescript.mjs";
const load = createTypeScriptLoader({}, { window: undefined, navigator: undefined });
const { CoopRoom } = load("src/multiplayer/coopRoom.ts");
const { MAX_COOP_PLAYERS } = load("src/multiplayer/coopLimits.ts");
const { copyBattlePolicy, sameBattlePolicy, battlePolicyForActor } = load("src/game/battlePolicy.ts");
const { BattleSyncClient } = load("src/game/battleSyncClient.ts");
const { createIndependentBattle } = load("src/game/independentBattle.ts");
const { battleChecksum } = load("src/game/battleChecksum.ts");
const { BATTLE_STEP_MS } = load("src/game/battleSimulation.ts");
const { cardUnlockRequirement } = load("src/data/cardUnlocks.ts");
const profile = (name, allowedCards, completed = []) => ({ name, completed,
  policy: copyBattlePolicy({ version: 1, allowedCards, slotCount: 6, reselectEnabled: true, pauseOnLocalModal: false }) });
function fixture() {
  const room = new CoopRoom("TEST", profile("Host", ["A", "X", "i"], ["1-1", "2-9"]));
  room.join(profile("Guest", ["B", "X"]));
  room.select("host", ["A", "X"]); room.select("guest", ["B", "X"]);
  return room;
}
function start(room) { room.ready("host", true); room.ready("guest", true); room.start("host", 123, false); }
function replica(room, actor, id = actor) {
  let runtime;
  const hash = () => battleChecksum(runtime.snapshot(runtime.world.loadout.ids[0]));
  const client = new BattleSyncClient({ restore: ({ replay }) => { runtime = createIndependentBattle(replay, { replica: true, checkpoint: replay.checkpoint }); },
    follow: (tick, commands) => runtime.session.followFrame(tick, commands, runtime.sessionRuntime), checksum: hash });
  room.connect(actor, id); client.connect(message => room.receive(actor, id, JSON.stringify(message)));
  const pump = () => { for (const text of room.poll(actor, id)) assert.notEqual(client.receiveText(text), "invalid"); };
  pump(); return { client, pump, hash, get runtime() { return runtime; } };
}
test("host chooses only completed stages; guest cannot configure/start and selections remain local", () => {
  const room = fixture();
  assert.deepEqual(room.state().levels, ["1-1", "2-9"]);
  assert.throws(() => room.configure("guest", "1-1", 3));
  assert.throws(() => room.configure("host", "1-2", 3));
  assert.throws(() => room.select("guest", ["A"]));
  assert.throws(() => room.start("host", 1, false));
  room.ready("host", true); room.ready("guest", true);
  assert.throws(() => room.start("guest", 1, false));
  room.configure("host", "2-9", 3); assert.ok(room.state().players.every(p => !p.ready));
  room.close();
});
test("independent wallets, own towers, local unlocks and two replicas agree", () => {
  const room = fixture(); start(room);
  const host = replica(room, "host"), guest = replica(room, "guest");
  const hash = () => battleChecksum(room.runtime.snapshot(room.runtime.world.loadout.ids[0]));
  const pump = () => { host.pump(); guest.pump(); assert.equal(host.hash(), hash()); assert.equal(guest.hash(), hash()); };
  pump();
  const before = room.runtime.world.economy.balance("guest");
  let receipt;
  host.client.request({ type: "operation", operation: { type: "deploy", card: "A", cell: { lane: 3, column: 2 }, expected: null } }, r => receipt = r);
  pump(); assert.equal(receipt.result, "deployed");
  assert.equal(room.runtime.world.economy.balance("guest"), before);
  const tower = room.runtime.world.towers[0]; assert.equal(tower.ownerId, "host");
  guest.client.request({ type: "operation", operation: { type: "erase", target: { kind: "tower", id: tower.entityId } } }, r => receipt = r);
  pump(); assert.equal(receipt.result, "forbidden"); assert.equal(room.runtime.world.towers.length, 1);
  assert.equal(room.runtime.executeControl("guest", { type: "pause", paused: true }), "forbidden");
  assert.equal(room.runtime.executeControl("guest", { type: "reselect", cards: ["A"] }), "forbidden");
  assert.equal(battlePolicyForActor(room.runtime.session.policy, "guest").allowedCards.includes("A"), false);
  assert.equal(sameBattlePolicy(room.runtime.session.policy, host.runtime.session.policy), true);
  room.disconnect("guest", "stale-connection"); assert.equal(room.links.has("guest"), true);
  room.close(); host.client.dispose(); guest.client.dispose();
});
test("cooperative battle can reach terminal state and synchronize it to both players", () => {
  const room = fixture(); start(room); const host = replica(room, "host"), guest = replica(room, "guest");
  for (let i = 0; i < 12000 && !room.runtime.world.gameOver; i++) {
    room.runtime.session.advance(BATTLE_STEP_MS, room.runtime.sessionRuntime);
    if (i % 6 === 0 || room.runtime.world.gameOver) { room.sync.publish(room.runtime.world.gameOver); host.pump(); guest.pump(); }
  }
  assert.equal(room.runtime.world.gameOver, true);
  assert.equal(host.runtime.world.gameOver, true); assert.equal(guest.runtime.world.gameOver, true);
  assert.equal(host.hash(), guest.hash());
  room.close(); host.client.dispose(); guest.client.dispose();
});
test("local i unlock is now 2-9", () => assert.equal(cardUnlockRequirement("i"), "2-9"));

test("cooperative actors cannot enable or use debug tools even if control state was enabled", () => {
  const room = fixture(); start(room);
  try {
    room.runtime.session.controls.debugEnabled = true;
    for (const actor of ["host", "guest"]) {
      for (const control of [{ type: "debugMode", enabled: true }, { type: "debugChars" },
        { type: "debugDamage", mode: "super", point: { x: 500, y: 300 } }]) {
        assert.equal(room.runtime.executeControl(actor, control), "forbidden");
      }
    }
  } finally { room.close(); }
});

test("rooms allow 2-4 players, assign unique identities and require everyone ready", () => {
  for (let count = 1; count <= MAX_COOP_PLAYERS; count++) {
    const room = new CoopRoom("TEST", profile("Host", ["A"], ["1-1"]));
    try {
      for (let i = 1; i < count; i++) assert.equal(room.join(profile(`Guest ${i}`, ["B"])), i === 1 ? "guest" : `guest${i}`);
      const state = room.state();
      assert.equal(state.maxPlayers, MAX_COOP_PLAYERS);
      assert.equal(new Set(state.players.map(p => p.id)).size, count);
      if (count === MAX_COOP_PLAYERS) assert.throws(() => room.join(profile("Extra", ["A"])), /full/);
      for (const [index, p] of state.players.entries()) {
        room.select(p.id, index === 0 ? ["A"] : ["B"]);
        assert.throws(() => room.start("host", 123, false), /ready/);
        room.ready(p.id, true);
      }
      if (count === 1) assert.throws(() => room.start("host", 123, false), /two players/);
      else {
        room.start("host", 123, false);
        assert.equal(room.runtime.session.policy.players.length, count);
        assert.throws(() => room.join(profile("Late", ["A"])), /already started/);
      }
    } finally { room.close(); }
  }
});

test("four players keep ownership and wallets separate, wait for all links and recover a missing peer", async () => {
  const room = fixture();
  room.join(profile("Guest 2", ["B"])); room.join(profile("Guest 3", ["B"]));
  room.select("guest2", ["B"]); room.select("guest3", ["B"]);
  for (const p of room.players) room.ready(p.id, true);
  room.start("host", 123, false);
  const replicas = [];
  try {
    const actors = room.players.map(p => p.id);
    const hash = () => battleChecksum(room.runtime.snapshot(room.runtime.world.loadout.ids[0]));
    const pump = () => { for (const r of replicas) { r.pump(); assert.equal(r.hash(), hash()); } };
    for (const actor of actors.slice(0, -1)) replicas.push(replica(room, actor));
    const initialTick = room.runtime.session.clock.tick;
    await room.loop.host.advance(BATTLE_STEP_MS);
    assert.equal(room.runtime.session.clock.tick, initialTick, "Three links must not start a four-player battle");
    replicas.push(replica(room, actors.at(-1)));
    await room.loop.host.advance(BATTLE_STEP_MS * 6); pump();
    assert.ok(room.runtime.session.clock.tick > initialTick);
    for (const [index, actor] of actors.entries()) {
      const otherBalances = actors.filter(id => id !== actor).map(id => room.runtime.world.economy.balance(id));
      let receipt;
      replicas[index].client.request({ type: "operation", operation: { type: "deploy", card: index ? "B" : "A",
        cell: { lane: index, column: 2 }, expected: null } }, r => receipt = r);
      pump(); assert.equal(receipt.result, "deployed");
      assert.equal(room.runtime.world.towers.at(-1).ownerId, actor);
      assert.deepEqual(actors.filter(id => id !== actor).map(id => room.runtime.world.economy.balance(id)), otherBalances);
    }
    let receipt;
    replicas[3].client.request({ type: "operation", operation: { type: "erase", target: { kind: "tower", id: room.runtime.world.towers[2].entityId } } }, r => receipt = r);
    pump(); assert.equal(receipt.result, "forbidden");
    assert.equal(room.runtime.executeControl("guest2", { type: "reselect", cards: ["A"] }), "forbidden");
    room.disconnect("guest3");
    const stoppedTick = room.runtime.session.clock.tick;
    await room.loop.host.advance(BATTLE_STEP_MS * 6);
    assert.equal(room.runtime.session.clock.tick, stoppedTick);
    replicas.pop().client.dispose();
    replicas.push(replica(room, "guest3", "reconnected"));
    room.disconnect("guest3", "guest3");
    assert.equal(room.links.has("guest3"), true);
    await room.loop.host.advance(BATTLE_STEP_MS * 6); pump();
    assert.ok(room.runtime.session.clock.tick > stoppedTick);
  } finally { room.close(); for (const r of replicas) r.client.dispose(); }
});
