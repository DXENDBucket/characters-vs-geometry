import assert from "node:assert/strict";
import { test } from "node:test";
import { load, createRuntime, step, cloneCheckpoint, captureBattleSnapshot, battleChecksum } from "./helpers/battle-runtime.mjs";
const { getTowerSkillState } = load("src/game/skillState.ts");
const { chargeTowerSkill, towerSkillStoredCharges } = load("src/game/towerSkillRules.ts");
const { fireRingPoint, updateFireRing } = load("src/game/fireRingRules.ts");
const { CELL_WIDTH } = load("src/config.ts");
const { getCardDefinition } = load("src/registry/cardDefinitions.ts");
const { createEnemyState } = load("src/game/enemyState.ts");
const ring = count => ({ startedAt: 0, count, strength: 75, nextHits: Array.from({ length: count }, () => ({})) });

test("tilde unlocks after AE-EX-1 with attack-category stats and level-scaled burning", () => {
  const card = getCardDefinition("~");
  assert.deepEqual([card.category, card.cost, card.cooldown, card.attackPower], ["attack", 325, 8000, 300]);
  assert.equal(load("src/data/cardUnlocks.ts").cardUnlockRequirement("~"), "AE-EX-1");
  const { towerPreviewStats } = load("src/encyclopediaDetails.ts");
  for (const [level, multiplier] of [[1, .25], [2, .45], [3, .65]]) {
    const stats = towerPreviewStats(card, level);
    assert.equal(stats.attackPower, 300); assert.equal(stats.attackMultiplier, multiplier);
  }
});

test("shared charge capacity caps tilde at seven and w at two without changing initial SP", () => {
  for (const [id, maximum] of [["~", 7], ["w", 2]]) {
    const state = { sp: 0, spBuffer: 0, activeUntil: 0 };
    chargeTowerSkill(id, state, 100, 100000);
    assert.equal(towerSkillStoredCharges(id, state), maximum);
    assert.equal(state.spBuffer, 0);
  }
  assert.equal(load("src/game/towerSkillRules.ts").initialTowerSkillStates("w").airPatrol.sp, 8);
});

test("fireballs have equal angular spacing and a deterministic 3/3/3 second radius", () => {
  for (const count of [1, 3, 7]) {
    const state = ring(count);
    for (const [time, radius] of [[0, 0], [1500, 1.25], [3000, 2.5], [4500, 2.5], [6000, 2.5], [7500, 1.25], [9000, 0]]) {
      const points = Array.from({ length: count }, (_, i) => fireRingPoint(state, i, time));
      for (const p of points) assert.ok(Math.abs(Math.hypot(p.x, p.y) - radius * CELL_WIDTH) < 1e-4);
      if (count > 1 && radius > 0) for (let i = 0; i < count; i++) {
        const a = points[i], b = points[(i + 1) % count];
        assert.ok(Math.abs(Math.hypot(a.x - b.x, a.y - b.y) - 2 * radius * CELL_WIDTH * Math.sin(Math.PI / count)) < 1e-4);
      }
    }
  }
});

test("each fireball has an independent 750ms target cooldown and skips untargetable enemies", () => {
  const tower = { x: 500, y: 400, inPlay: true, fireRing: ring(3) };
  const enemy = createEnemyState({ kind: "trapezoid", lane: 3, x: 500, waveNumber: 1, waveWeight: 70, time: 0, finalDamageReduction: 0 }, () => .5);
  enemy.y = 400; enemy.entityId = "enemy:1";
  const hits = [];
  const update = time => updateFireRing(tower, time, [enemy], null, (...hit) => hits.push(hit));
  update(0); assert.equal(hits.length, 3);
  update(100); assert.equal(hits.length, 3);
  for (const time of [500, 749]) {
    for (let i = 0; i < 3; i++) {
      const point = fireRingPoint(tower.fireRing, i, time);
      enemy.x = tower.x + point.x; enemy.y = tower.y + point.y; update(time);
    }
    assert.equal(hits.length, 3);
  }
  for (let i = 0; i < 3; i++) {
    const point = fireRingPoint(tower.fireRing, i, 750);
    enemy.x = tower.x + point.x; enemy.y = tower.y + point.y; update(750);
  }
  assert.equal(hits.length, 6);
  assert.ok(hits.every(hit => hit[1] === 75 && hit[2] === 5000));
  for (const changes of [{ highFlightUntil: 10000 }, { burrowed: true }, { parenthesisCarrier: {} },
    { statusEffects: [{ name: "invincible", expiresAt: 10000 }] }, { solarBombDepleted: true }]) {
    tower.fireRing = ring(1); Object.assign(enemy, changes); update(0);
    assert.equal(hits.length, 6);
    for (const key of Object.keys(changes)) delete enemy[key];
    enemy.statusEffects ??= [];
  }
  update(9000); assert.equal(tower.fireRing, undefined);
});

test("tilde spends all full charges, retains partial charge, and charges while the ring is active", () => {
  const runtime = createRuntime(); runtime.initialize();
  const tower = runtime.deployment.spawnGeneratedTower("~", 3, 4, 2);
  const state = getTowerSkillState(tower, "fireRing"); state.sp = 19; state.spBuffer = .5;
  assert.equal(runtime.skills.activateManualSkills([tower], "~", null), "handled");
  assert.equal(state.sp, 4); assert.equal(state.spBuffer, .5);
  assert.equal(tower.fireRing.count, 3); assert.equal(tower.fireRing.strength, 135);
  runtime.world.battleTime = 1000; runtime.skills.update(1, 1000);
  assert.equal(state.sp, 5);
  assert.equal(runtime.skills.activateManualSkills([tower], "~", null), "cooldown");
  runtime.world.battleTime = 9000; runtime.skills.update(0, 9000);
  assert.equal(tower.fireRing, undefined);
  assert.equal(runtime.skills.activateManualSkills([tower], "~", null), "handled");
  assert.equal(tower.fireRing.count, 1);
});

test("w spends one of two charges, pauses during flight and clears charges on upgrade", () => {
  const runtime = createRuntime(); runtime.initialize();
  const tower = runtime.deployment.spawnGeneratedTower("w", 3, 4, 1);
  runtime.skills.update(20, 0);
  const state = tower.skills.airPatrol; assert.equal(state.sp, 20);
  assert.equal(runtime.skills.activateManualSkills([tower], "w", null), "handled");
  assert.equal(state.sp, 10);
  runtime.world.battleTime = 5000; runtime.skills.update(5, 5000);
  assert.equal(state.sp, 10);
  assert.equal(runtime.skills.activateManualSkills([tower], "w", null), "cooldown");
  runtime.world.battleTime = 10000; runtime.skills.update(0, 10000);
  assert.equal(runtime.skills.activateManualSkills([tower], "w", null), "handled");
  assert.equal(state.sp, 0);
  state.sp = 20; runtime.skills.resetTowerSkill(tower);
  assert.equal(state.sp, 0); assert.equal(state.activeUntil, 0);
});

test("fire ring burns are source-free independent layers, and active rings survive wire checkpoints", () => {
  const runtime = createRuntime(); runtime.initialize();
  const tower = runtime.deployment.spawnGeneratedTower("~", 3, 4, 1);
  runtime.spawnEnemy({ kind: "trapezoid", lane: 3, x: tower.x, waveNumber: 1, waveWeight: 70, time: 0, finalDamageReduction: 0 });
  const enemy = runtime.world.enemies[0]; enemy.y = tower.y; enemy.attackAt = 1e12;
  getTowerSkillState(tower, "fireRing").sp = 15;
  runtime.skills.activateManualSkills([tower], "~", null);
  runtime.skills.update(0, 0);
  assert.equal(enemy.statusEffects.filter(e => e.name === "burning").length, 3);
  assert.ok(enemy.statusEffects.every(e => e.strength === 75 && e.expiresAt === 5000));
  const restored = cloneCheckpoint(runtime, undefined, true);
  assert.deepEqual(restored.world.towers[0].fireRing, tower.fireRing);
  for (const battle of [runtime, restored]) step(battle, 600);
  assert.equal(runtime.world.towers[0].fireRing, undefined);
  assert.equal(battleChecksum(captureBattleSnapshot(runtime.snapshot("A"))), battleChecksum(captureBattleSnapshot(restored.snapshot("A"))));
});

test("pipeline payload preserves the spent charges and imitation replays the complete ring", () => {
  const runtime = createRuntime(); runtime.initialize();
  const source = runtime.deployment.spawnGeneratedTower("~", 3, 4, 1);
  getTowerSkillState(source, "fireRing").sp = 35;
  const { storeTowerAction } = load("src/game/pipelineActionPayload.ts");
  let payload;
  runtime.skillRuntime.onTowerAction = (tower, event) => { payload = storeTowerAction(tower, getCardDefinition("~"), event, 0); return true; };
  runtime.skills.activateManualSkills([source], "~", null);
  assert.equal(source.fireRing, undefined); assert.equal(payload.action.event.charges, 7);
  assert.equal(payload.damage, 75 * 7 * 5);
  runtime.skills.imitateSkill(source, payload.action.event);
  assert.equal(source.fireRing.count, 7);
});
