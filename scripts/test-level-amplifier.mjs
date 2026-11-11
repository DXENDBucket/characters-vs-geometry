import assert from "node:assert/strict";
import { test } from "node:test";
import { load, createRuntime, step, cloneCheckpoint, battleChecksum } from "./helpers/battle-runtime.mjs";
const { getCardDefinition } = load("src/registry/cardDefinitions.ts");
const { cardUnlockRequirement } = load("src/data/cardUnlocks.ts");
const { effectiveTowerLevel } = load("src/game/towerRules.ts");
const { effectiveLevelForLevel, volleyShotCount } = load("src/game/upgrades.ts");
const { towerInPlacementLayer, towerCellMembers, towerAreaTargets, amplifierAtPoint } = load("src/game/towerOccupancy.ts");
const { damageTower } = load("src/game/unitLifecycle.ts");
const { getBlockingTowerFromOccupied } = load("src/game/enemyBlockingRules.ts");
const { createEnemyState } = load("src/game/enemyState.ts");
const setup = () => { const r = createRuntime(); r.initialize(); return r; };
const spawn = (r, type, level = 1, lane = 3, column = 4) => r.deployment.spawnGeneratedTower(type, lane, column, level);

test("amplifier and topology card use requested price, cooldown and unlock", () => {
  const a = getCardDefinition("^");
  assert.deepEqual([a.category, a.cost, a.cooldown, a.maxHp, a.armor, a.magicResistance, a.attackPower],
    ["function", 7500, 180000, 1200, 150, 0, 0]);
  assert.equal(cardUnlockRequirement("^"), "AE-EX-2");
  const t = getCardDefinition("&"); assert.deepEqual([t.cost, t.cooldown], [3600, 90000]);
});

test("three independent layers work in every placement order, including selecting the caret", () => {
  for (const order of [["^", "A", "()"], ["()", "^", "A"], ["A", "()", "^"], ["^", "()", "A"], ["A", "^", "()"], ["()", "A", "^"]]) {
    const r = setup();
    const towers = order.map(type => spawn(r, type));
    assert.ok(towers.every(Boolean));
    const inner = towers.find(t => t.type === "A"), amplifier = towers.find(t => t.type === "^");
    assert.equal(r.world.occupied.get("3:4"), inner);
    for (const tower of towers) assert.equal(towerInPlacementLayer(r.world.occupied, 3, 4, tower.type), tower);
    assert.equal(towerCellMembers(inner).length, 3);
    assert.deepEqual(towerAreaTargets(towers), [inner]);
    assert.equal(amplifierAtPoint(inner, inner.x, inner.y - 25), amplifier);
    assert.equal(amplifierAtPoint(inner, inner.x - 10, inner.y - 33), amplifier);
    assert.equal(amplifierAtPoint(inner, inner.x + 35, inner.y - 5), amplifier);
    assert.equal(amplifierAtPoint(inner, inner.x, inner.y), undefined);
    assert.equal(spawn(r, "^"), null);
  }
});

test("amplified levels and the amplifier itself keep the shared level softcap", () => {
  const r = setup(), a = spawn(r, "A", 20), amplifier = spawn(r, "^", 1);
  assert.equal(a.level, 20); assert.equal(effectiveTowerLevel(a), 40);
  assert.equal(volleyShotCount("A", effectiveTowerLevel(a)), effectiveLevelForLevel(40));
  assert.ok(volleyShotCount("A", effectiveTowerLevel(a)) < 40);
  amplifier.level = 40; r.board.refresh();
  assert.equal(a.levelMultiplier, effectiveLevelForLevel(40) + 1);
  assert.equal(effectiveTowerLevel(a), 20 * a.levelMultiplier);
  r.removeTower(amplifier); r.board.refresh(); assert.equal(effectiveTowerLevel(a), 20);
  const expensive = spawn(r, "&", 2, 2, 4); spawn(r, "^", 1, 2, 4);
  assert.equal(effectiveTowerLevel(expensive), 2);
});

test("amplifier is immune, does not block, and dies only after losing its last companion", () => {
  const r = setup(), amplifier = spawn(r, "^");
  step(r, 2); assert.equal(amplifier.inPlay, true);
  for (const type of ["physical", "magic", "true"]) damageTower(r.lifecycle, amplifier, 999999, type);
  assert.equal(amplifier.hp, 1200);
  const enemy = createEnemyState({ kind: "circle", lane: 3, x: amplifier.x, waveNumber: 1, waveWeight: 10, time: 0, finalDamageReduction: 0 }, () => .5);
  enemy.y = amplifier.y;
  assert.equal(getBlockingTowerFromOccupied(r.world.occupied, enemy), undefined);
  const a = spawn(r, "A"), shell = spawn(r, "()");
  r.removeTower(a); assert.equal(amplifier.inPlay, true);
  r.removeTower(shell); assert.equal(amplifier.inPlay, false);
});

test("NUL suspends amplification without killing it, including checkpoint restore", () => {
  const r = setup(), a = spawn(r, "A"), amplifier = spawn(r, "^");
  r.nullification.start(r.world.battleTime, 1000, [a]);
  assert.equal(amplifier.inPlay, true);
  const restored = cloneCheckpoint(r, undefined, true);
  step(r, 65); step(restored, 65);
  assert.equal(amplifier.inPlay, true); assert.equal(a.inPlay, true);
  assert.equal(effectiveTowerLevel(a), 2);
  assert.equal(battleChecksum(r.snapshot("A")), battleChecksum(restored.snapshot("A")));
  r.nullification.start(r.world.battleTime, 1000, [amplifier]);
  assert.equal(effectiveTowerLevel(a), 1);
  step(r, 65); assert.equal(effectiveTowerLevel(a), 2);
});

test("moving an entire cell preserves amplification; moving its last ordinary tower kills the amplifier", () => {
  const r = setup(), a = spawn(r, "A"), amplifier = spawn(r, "^"), shell = spawn(r, "()");
  const move = (towers, column) => r.shifter.executeMove({ type: "moveTowers",
    sources: towers.map(t => ({ towerId: t.id, lane: t.lane, column: t.column })), destination: { lane: 3, column } });
  assert.equal(move([a, amplifier, shell], 5), "moved");
  assert.equal(amplifier.inPlay, true); assert.equal(effectiveTowerLevel(a), 2);
  r.shifter.reset(); assert.equal(move([a, shell], 6), "moved");
  assert.equal(amplifier.inPlay, false); assert.equal(effectiveTowerLevel(a), 1);
});

test("box push moves all three layers together and sealing removes all of them", () => {
  const r = setup(), source = spawn(r, "#", 1, 3, 3), a = spawn(r, "A"), amp = spawn(r, "^"), shell = spawn(r, "[]");
  assert.equal(r.push.push(source, 3, 4, true), true);
  for (const tower of [a, amp, shell]) assert.equal(tower.column, 5);
  assert.equal(amp.inPlay, true); assert.equal(effectiveTowerLevel(a), 2);
  r.removeTower(a); r.removeTower(shell); assert.equal(amp.inPlay, false);
});

test("the amplifier can be selected for normal automatic upgrades independently of its occupant", () => {
  const r = createRuntime("1-9", ["A", "^", "B"]); r.initialize();
  const a = spawn(r, "A"), amp = spawn(r, "^"); amp.autoUpgrade = true;
  r.session.controls.autoUpgradeEnabled = true; r.world.chars = 20000;
  r.world.loadout.byId.get("^").readyAt = 0;
  r.deployment.attemptAutoUpgrades();
  assert.equal(amp.level, 2); assert.equal(a.level, 1); assert.equal(effectiveTowerLevel(a), 3);
});
