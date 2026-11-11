import assert from "node:assert/strict";
import { test } from "node:test";
import { createTypeScriptLoader } from "./helpers/load-typescript.mjs";

// Load the same damage/removal rules used by GameScene, without engine or module stubs.
const load = createTypeScriptLoader();
const life = load("src/game/unitLifecycle.ts");
const health = load("src/game/towerHealthRules.ts");
const enemyHealth = load("src/game/enemyHealth.ts");
const stats = load("src/game/unitStatRules.ts");
const auras = load("src/game/towerAuras.ts");
const { NO_UNIT_LIFECYCLE_PRESENTATION: silent } = load("src/game/unitLifecyclePresentation.ts");
const { createTowerState } = load("src/game/towerState.ts");
const { createEnemyState } = load("src/game/enemyState.ts");
const { createBossState } = load("src/game/bossState.ts");
const { getCardDefinition } = load("src/registry/cardDefinitions.ts");
const { enemyFamily, enemyRank } = load("src/registry/enemies.ts");
const { syncTowerOccupancy } = load("src/game/towerOccupancy.ts");
const { syncTowerTopology } = load("src/game/towerTopology.ts");
const { applyStatusEffect, hasStatusEffect } = load("src/game/statusEffects.ts");
const { addEnemyToField } = load("src/game/enemyRoster.ts");
const { captureBattleSnapshot } = load("src/game/captureBattleSnapshot.ts");
const { decodeSaveGraph } = load("src/game/saveGraph.ts");
const { updateTowerProjectiles } = load("src/game/projectileRuntime.ts");
const { createTowerProjectileState, createMortarProjectileState } = load("src/game/projectileState.ts");
const { NO_PROJECTILE_PRESENTATION } = load("src/game/projectilePresentation.ts");
const { BOARD_X, BOARD_Y, CELL_WIDTH, CELL_HEIGHT } = load("src/config.ts");
const { syncTowerWords } = load("src/game/towerWords.ts");
const x = col => BOARD_X + (col + .5) * CELL_WIDTH;
const y = lane => BOARD_Y + (lane + .5) * CELL_HEIGHT;
const tower = (type = "B", column = 3, lane = 3) =>
  createTowerState(getCardDefinition(type), lane, column, 0, lane * 100 + column);
const enemy = (kind = "triangle", column = 7, lane = 3) => createEnemyState({
  kind, lane, x: x(column), waveNumber: 1, waveWeight: 10, time: 0, finalDamageReduction: 0
}, () => .5);

function fixture(state = {}) {
  const events = [];
  const runtime = {
    towers: [], enemies: [], boss: null, projectiles: [], enemyProjectiles: [], mortarProjectiles: [],
    occupied: new Map(), battleTime: 1000, bossPhaseIndex: 0, finalDamageReduction: 0,
    tracker: { number: 1, defeatedWeight: 0 }, environmentHpMultiplier: 1,
    presentation: silent, ...state
  };
  Object.assign(runtime, {
    getBoss: () => runtime.boss, setBoss: boss => { runtime.boss = boss; },
    getWaveTracker: () => runtime.tracker,
    onEnemyDefeated: () => events.push("enemy"),
    onTowerDamaged: t => events.push(["damage", t.id]),
    onTowerRemoved: t => events.push(["removed", t.id]),
    endLevel: () => events.push("end"),
    spawnEnemy: options => {
      const unit = createEnemyState({ ...options, environmentHpMultiplier: runtime.environmentHpMultiplier }, () => .5);
      addEnemyToField(runtime.enemies, unit);
      enemyHealth.initializeEnemyHealthLinks(unit, runtime.enemies);
      events.push(["spawn", unit.kind]);
    }
  });
  syncTowerTopology(runtime.towers);
  syncTowerOccupancy(runtime.towers, runtime.occupied);
  return { runtime, events, snapshot: () => captureBattleSnapshot({
    towers: runtime.towers, enemies: runtime.enemies, boss: runtime.boss, projectiles: runtime.projectiles,
    enemyProjectiles: runtime.enemyProjectiles, mortarProjectiles: runtime.mortarProjectiles, battleTime: runtime.battleTime
  }) };
}

test("WALL reduces physical damage after armor, with actual blocking rather than proximity alone", () => {
  const defender = tower("B"), attacker = enemy("triangle", 7);
  const f = fixture({ towers: [defender], enemies: [attacker] });
  defender.wordPhysicalReduction = { idle: .15, blocking: .3 };
  const hit = (type, expected) => {
    defender.hp = defender.maxHp;
    life.damageTower(f.runtime, defender, 1000, type);
    assert.ok(Math.abs(defender.maxHp - defender.hp - expected) < 1e-8);
  };
  hit("physical", 425); // (1000 - 500 armor) * .85
  attacker.x = defender.x + 38;
  hit("physical", 350);
  applyStatusEffect(attacker, "flying", 10000, 0);
  hit("physical", 425);
  hit("magic", 1000); hit("true", 1000);
  attacker.statusEffects = []; attacker.inPlay = false;
  hit("physical", 425);
});

test("WALL blocking mitigation resolves protective shells before pipeline absorption", () => {
  const inner = tower("A"), shell = tower("()"), attacker = enemy("triangle", 3);
  shell.wordPhysicalReduction = { idle: .15, blocking: .3 };
  const amounts = [], f = fixture({ towers: [inner, shell], enemies: [attacker],
    absorbTowerDamage: (_tower, amount) => { amounts.push(amount); return amount / 2; } });
  const hp = shell.hp;
  life.damageTower(f.runtime, inner, 1000, "physical");
  const reduced = (1000 - shell.finalStats.armor) * .7;
  assert.ok(Math.abs(amounts[0] - reduced) < 1e-8);
  assert.ok(Math.abs(hp - shell.hp - reduced / 2) < 1e-8);
  assert.equal(inner.hp, inner.maxHp);
});

test("FIRE derives independent source-free burns from pre-mitigation damage and ticks exactly five times", () => {
  const letters = [..."FIRE"].map((id, column) => tower(id, column, 3));
  const source = tower("A", 6, 3), outside = tower("A", 6, 2), target = enemy("trapezoid");
  const f = fixture({ towers: [...letters, source, outside], enemies: [target], battleTime: 0 });
  syncTowerWords(f.runtime.towers);
  assert.deepEqual(source.wordBurning, { ratio: .1, duration: 5000 });
  assert.equal(outside.wordBurning, undefined);
  const hp = target.hp;
  life.damageEnemy(f.runtime, target, 1000, "physical", source);
  // 100 armor: 900 physical damage; raw 1000 yields a 100-strength burn, then 80 MR leaves 20.
  assert.ok(Math.abs(target.hp - (hp - 900 - 20)) < 1e-8);
  assert.equal(target.statusEffects.length, 1, "Immediate burn must not retrigger FIRE");
  assert.deepEqual(target.statusEffects[0], { name: "burning", expiresAt: 5000, strength: 100, nextTickAt: 1000 });
  life.damageEnemy(f.runtime, target, 200, "true", source);
  life.damageEnemy(f.runtime, target, 100, "true", outside);
  life.damageEnemy(f.runtime, target, 100, "true");
  assert.equal(target.statusEffects.length, 2);
  const afterHits = target.hp;
  for (const time of [999, 1000, 1999, 2000, 2999, 3000, 3999, 4000, 4999, 5000, 6000]) {
    f.runtime.battleTime = time; life.updateBurningEffects(f.runtime);
    const ticks = Math.min(4, Math.floor(time / 1000));
    assert.ok(Math.abs(target.hp - (afterHits - ticks * (100 + 20) * .2)) < 1e-8);
  }
  assert.equal(target.statusEffects.length, 0);
});

test("FIRE does not double-dip resistance or difficulty reduction on enemies, towers or bosses", () => {
  const source = tower("A"), target = enemy("trapezoid"), boss = createBossState("cube", .5);
  source.wordBurning = { ratio: .1, duration: 5000 };
  target.baseStats.finalDamageReduction = .5;
  const f = fixture({ towers: [source], enemies: [target], boss, battleTime: 0 });
  const hp = target.hp;
  life.damageEnemy(f.runtime, target, 1000, "magic", source);
  assert.equal(target.statusEffects[0].strength, 100);
  assert.ok(Math.abs(target.hp - (hp - 100 - 10)) < 1e-8);
  life.damageBoss(f.runtime, 1000, "magic", boss, source);
  assert.equal(boss.statusEffects[0].strength, 100);
  const defender = tower("O"); f.runtime.towers.push(defender);
  life.damageTower(f.runtime, defender, 1000, "physical", source);
  assert.equal(defender.statusEffects[0].strength, 100);
});

test("CHAIN bounces raw damage once to the nearest enemy, preserving hit type and armor checks", () => {
  const source = tower("A"), first = enemy("trapezoid", 7), nearest = enemy("trapezoid", 8), far = enemy("trapezoid", 10);
  source.wordChainOnHit = .75;
  first.baseStats.finalDamageReduction = .5;
  const f = fixture({ towers: [source], enemies: [first, far, nearest] });
  const hp = first.hp;
  life.damageEnemy(f.runtime, first, 1000, "physical", source, { singleTarget: true });
  assert.equal(first.hp, hp - 450);
  assert.equal(nearest.hp, hp - 650, "750 raw minus the second target's 100 armor");
  assert.equal(far.hp, hp, "No second bounce");
  life.damageEnemy(f.runtime, first, 100, "magic", source, { singleTarget: true });
  assert.ok(Math.abs(nearest.hp - (hp - 650 - 15)) < 1e-8);
  life.damageEnemy(f.runtime, first, 100, "true", source, { singleTarget: true });
  assert.ok(Math.abs(nearest.hp - (hp - 650 - 15 - 75)) < 1e-8);
});

test("CHAIN supports lethal first hits and bosses in either direction, but not invincible first hits", () => {
  const source = tower("A"), first = enemy("trapezoid", 7), boss = createBossState("cube", 0);
  source.wordChainOnHit = .75;
  boss.x = x(8); boss.y = first.y;
  const f = fixture({ towers: [source], enemies: [first], boss });
  const hp = boss.hp;
  first.hp = 1;
  life.damageEnemy(f.runtime, first, 1000, "true", source, { singleTarget: true });
  assert.equal(first.inPlay, false);
  assert.equal(boss.hp, hp - 750);
  const next = enemy("trapezoid", 9); f.runtime.enemies.push(next);
  const nextHp = next.hp;
  life.damageBoss(f.runtime, 1000, "true", boss, source, { singleTarget: true });
  assert.equal(next.hp, nextHp - 750);
  boss.invincibleUntil = 2000;
  life.damageBoss(f.runtime, 1000, "true", boss, source, { singleTarget: true });
  assert.equal(next.hp, nextHp - 750);
  applyStatusEffect(next, "invincible", 1000, f.runtime.battleTime);
  life.damageEnemy(f.runtime, next, 1000, "true", source, { singleTarget: true });
  assert.equal(boss.hp, hp - 1750);
});

test("CHAIN skips untargetable enemies, does nothing without another target, and keeps on-hit source", () => {
  const source = tower("A"), first = enemy("trapezoid", 5), flying = enemy("trapezoid", 5.1), burrowed = enemy("trapezoid", 5.2);
  source.wordChainOnHit = .75;
  flying.highFlightUntil = 5000; burrowed.burrowed = true;
  const f = fixture({ towers: [source], enemies: [first, flying, burrowed] });
  const hp = first.hp;
  life.damageEnemy(f.runtime, first, 100, "true", source, { singleTarget: true });
  assert.equal(first.hp, hp - 100); assert.equal(flying.hp, hp); assert.equal(burrowed.hp, hp);
  const nearest = enemy("trapezoid", 7); f.runtime.enemies.push(nearest);
  source.wordBurning = { ratio: .1, duration: 5000 }; source.wordStasisOnHit = 250;
  life.damageEnemy(f.runtime, first, 1000, "physical", source, { singleTarget: true });
  assert.equal(nearest.statusEffects.find(e => e.name === "burning").strength, 75);
  assert.equal(nearest.statusEffects.find(e => e.name === "stasis").expiresAt, 1250);
});

test("real CHAIN projectile multi-hits remain separate, while explosive shells never bounce", () => {
  for (const type of ["bolt", "shell"]) {
    const source = tower("A"), first = enemy("trapezoid", 7), next = enemy("trapezoid", 9);
    source.wordChainOnHit = .75;
    const f = fixture({ towers: [source], enemies: [first, next] }), r = f.runtime;
    const hp = next.hp;
    r.projectiles.push(createTowerProjectileState({ type, lane: 3, x: first.x, y: first.y, sourceTower: source,
      speed: 0, damage: 200, damageType: "physical", hitCount: 2, splashRadius: 20, angleDegrees: 0, maxX: Infinity }));
    updateTowerProjectiles({ ...r, presentation: NO_PROJECTILE_PRESENTATION,
      damageEnemy: (...args) => life.damageEnemy(r, ...args), damageBoss: (...args) => life.damageBoss(r, ...args) }, 0);
    assert.equal(next.hp, type === "bolt" ? hp - 100 : hp, "Each bounce is 150 minus 100 armor, not merged");
  }
});

test("S's targeted mortar and lasers cannot trigger CHAIN even when only one enemy is hit", () => {
  const { TowerSkillSimulation } = load("src/game/towerSkillSimulation.ts");
  const { cardBehaviorsById } = load("src/game/cardBehaviorRules.ts");
  const { NO_TOWER_SKILL_PRESENTATION } = load("src/game/towerSkillPresentation.ts");
  const { NO_TOWER_COMBAT_PRESENTATION } = load("src/game/towerCombatPresentation.ts");
  for (const type of ["S", "d"]) {
    const source = tower(type, 4), first = enemy("trapezoid", 5), outside = enemy("trapezoid", 5, 0);
    source.wordChainOnHit = .75;
    const f = fixture({ towers: [source], enemies: [first, outside] }), r = f.runtime;
    const hp = outside.hp, firstHp = first.hp;
    const runtime = { ...r, getDefinition: getCardDefinition, gameOver: false,
      presentation: type === "S" ? NO_TOWER_SKILL_PRESENTATION : NO_TOWER_COMBAT_PRESENTATION,
      damageEnemy: (...args) => life.damageEnemy(r, ...args), damageBoss: (...args) => life.damageBoss(r, ...args) };
    if (type === "S") new TowerSkillSimulation(() => runtime).detonateSpellMortar(first.x, first.y, 1000, "magic", source);
    else cardBehaviorsById.d.execute(source, getCardDefinition("d"), runtime, 1);
    assert.ok(first.hp < firstHp, `${type} actually hit its target`);
    assert.equal(outside.hp, hp, `${type} must not bounce to the only other enemy`);
  }
});

test("burns retain separate durations and work on towers, without creating attacker attribution", () => {
  const target = tower("B"), f = fixture({ towers: [target], battleTime: 0 });
  const hp = target.hp;
  target.wordBurning = { ratio: .1, duration: 3000 };
  life.applyBurning(f.runtime, target, 100, 1000);
  life.applyBurning(f.runtime, target, 200, 3000);
  assert.equal(target.hp, hp - 300);
  f.runtime.battleTime = 1000; life.updateBurningEffects(f.runtime);
  assert.equal(target.hp, hp - 500);
  assert.equal(target.statusEffects.length, 1);
  f.runtime.battleTime = 2000; life.updateBurningEffects(f.runtime);
  assert.equal(target.hp, hp - 700);
  f.runtime.battleTime = 3000; life.updateBurningEffects(f.runtime);
  assert.equal(target.hp, hp - 700);
  assert.equal(target.statusEffects.length, 0);
});

test("ICE applies 250ms stasis only on sourced successful hits, refreshes without stacking, and ignores bosses", () => {
  const letters = [..."ICE"].map((id, column) => tower(id, column, 3));
  const source = tower("A", 6, 3), outside = tower("A", 6, 2), target = enemy("trapezoid");
  const boss = createBossState("cube", 0);
  const f = fixture({ towers: [...letters, source, outside], enemies: [target], boss, battleTime: 0 });
  syncTowerWords(f.runtime.towers);
  assert.equal(source.wordStasisOnHit, 250);
  life.damageEnemy(f.runtime, target, 100, "true", outside);
  life.damageEnemy(f.runtime, target, 100, "true");
  assert.equal(target.statusEffects.length, 0);
  applyStatusEffect(target, "invincible", 50, 0);
  assert.equal(life.damageEnemy(f.runtime, target, 100, "true", source), false);
  assert.equal(target.statusEffects.some(effect => effect.name === "stasis"), false);
  f.runtime.battleTime = 50; life.damageEnemy(f.runtime, target, 100, "true", source);
  assert.equal(target.statusEffects[0].expiresAt, 300);
  f.runtime.battleTime = 200; life.damageEnemy(f.runtime, target, 100, "true", source);
  assert.equal(target.statusEffects.length, 1);
  assert.equal(target.statusEffects[0].expiresAt, 450);
  const { statusSpeedMultiplier } = load("src/game/statusEffects.ts");
  assert.equal(statusSpeedMultiplier(target, 449), .7);
  assert.equal(statusSpeedMultiplier(target, 450), 1);
  life.damageBoss(f.runtime, 100, "true", boss, source);
  assert.equal(boss.statusEffects.length, 0);
});

test("burning respects invincibility, continues during high flight, and counts lethal damage once", () => {
  const target = enemy(), source = tower("A"), f = fixture({ enemies: [target], towers: [source], battleTime: 0 });
  source.wordBurning = { ratio: .1, duration: 3000 };
  applyStatusEffect(target, "invincible", 500, 0);
  const hp = target.hp;
  assert.equal(life.damageEnemy(f.runtime, target, 100, "true", source), false);
  assert.equal(target.hp, hp);
  assert.equal(target.statusEffects.some(effect => effect.name === "burning"), false);
  f.runtime.battleTime = 500;
  life.applyBurning(f.runtime, target, 100, 3000);
  applyStatusEffect(target, "highFlying", 5000, 500);
  f.runtime.battleTime = 1500; life.updateBurningEffects(f.runtime);
  assert.equal(target.hp, hp - 200);
  target.hp = 1;
  f.runtime.battleTime = 2500; life.updateBurningEffects(f.runtime);
  assert.equal(target.inPlay, false);
  assert.deepEqual(f.events, ["enemy"]);
  life.updateBurningEffects(f.runtime);
  assert.deepEqual(f.events, ["enemy"]);
});

test("Boss copy burns are independent while damaging their common health pool", () => {
  const boss = createBossState("octahedron", 0), copy = createBossState("octahedron", 0);
  boss.octahedronCopies = [copy];
  const source = tower("A"), f = fixture({ towers: [source], boss, battleTime: 0 });
  source.wordBurning = { ratio: .1, duration: 3000 };
  const hp = boss.hp;
  life.damageBoss(f.runtime, 1000, "true", copy, source);
  assert.ok(boss.hp < hp - 800);
  assert.equal(boss.hp, copy.hp);
  assert.equal(copy.statusEffects.length, 1);
  assert.equal(boss.statusEffects.length, 0);
  const before = boss.hp;
  copy.invincibleUntil = 1500;
  f.runtime.battleTime = 1000; life.updateBurningEffects(f.runtime);
  assert.equal(boss.hp, before);
  f.runtime.battleTime = 2000; life.updateBurningEffects(f.runtime);
  assert.ok(boss.hp < before);
  assert.equal(boss.hp, copy.hp);
});

test("death spreads each burn equally across both teams inside a circular radius, preserving remaining duration", () => {
  const source = enemy("triangle", 4), friendly = tower("B", 3), nearby = enemy("circle", 5), diagonal = enemy("circle", 5, 4);
  const nul = tower("B", 4, 2); nul.nullified = true;
  const f = fixture({ towers: [friendly, nul], enemies: [source, nearby, diagonal], battleTime: 0 });
  life.applyBurning(f.runtime, source, 120, 3000);
  life.applyBurning(f.runtime, source, 60, 5000);
  const hp = [friendly.hp, nearby.hp];
  const pulses = []; f.runtime.presentation = { ...silent, burningSpread: (...args) => pulses.push(args) };
  f.runtime.battleTime = 750;
  life.damageEnemy(f.runtime, source, 1e8, "true");
  assert.equal(source.inPlay, false);
  for (const [i, unit] of [friendly, nearby].entries()) {
    assert.deepEqual(unit.statusEffects, [
      { name: "burning", expiresAt: 3000, strength: 60, nextTickAt: 1750 },
      { name: "burning", expiresAt: 5000, strength: 30, nextTickAt: 1750 }
    ]);
    assert.equal(unit.hp, hp[i] - 90);
  }
  assert.equal(diagonal.statusEffects.length, 0);
  assert.equal(nul.statusEffects.length, 0);
  assert.deepEqual(pulses, [[source.x, source.y, CELL_WIDTH * 1.2]]);
});

test("tower deaths spread burning but administrative removal does not", () => {
  const source = tower("B", 4), target = enemy("triangle", 5);
  const f = fixture({ towers: [source], enemies: [target], battleTime: 0 });
  life.applyBurning(f.runtime, source, 100, 3000);
  life.damageTower(f.runtime, source, 1e8, "true");
  assert.equal(target.statusEffects[0].strength, 100);
  assert.equal(target.hp, target.maxHp - 100);
  const erased = tower("B", 4); f.runtime.towers.push(erased);
  life.applyBurning(f.runtime, erased, 100, 3000);
  life.removeTower(f.runtime, erased);
  assert.equal(target.statusEffects.length, 1);
});

test("mass burning deaths settle without recursive spreads or duplicate defeated counts", () => {
  const source = enemy("trapezoid", 4), targets = Array.from({ length: 200 }, () => enemy("circle", 4));
  const f = fixture({ enemies: [source, ...targets], battleTime: 0 });
  life.applyBurning(f.runtime, source, 5000, 3000);
  for (const target of targets) target.hp = 1;
  life.damageEnemy(f.runtime, source, 1e8, "true");
  assert.equal(f.runtime.enemies.length, 0);
  assert.equal(f.events.filter(event => event === "enemy").length, 201);
});

test("Boss death transfers burns once and expired burns never spread", () => {
  const boss = createBossState("cube", 0), target = tower("B", 3);
  boss.x = target.x + CELL_WIDTH; boss.y = target.y;
  const f = fixture({ boss, towers: [target], battleTime: 0 });
  life.applyBurning(f.runtime, boss, 100, 3000);
  boss.hp = 1;
  f.runtime.battleTime = 500; life.damageBoss(f.runtime, 10, "true");
  assert.equal(f.runtime.boss, null);
  assert.equal(target.statusEffects.length, 1);
  assert.equal(target.statusEffects[0].expiresAt, 3000);
  assert.equal(target.hp, target.maxHp - 100);
  const other = enemy("triangle", 4); f.runtime.enemies.push(other);
  life.applyBurning(f.runtime, other, 100, 500);
  f.runtime.battleTime = 1000; life.damageEnemy(f.runtime, other, 1e8, "true");
  assert.equal(target.statusEffects.length, 1, "A burn expiring at the death timestamp does not spread");
});

test("damage uses shell defenses without overflow, and true damage bypasses absorption", () => {
  const inner = tower(), guard = tower("()"), f = fixture({ towers: [inner, guard] });
  const hp = inner.hp, guardHp = guard.hp, calls = [];
  f.runtime.absorbTowerDamage = (t, amount, type) => { calls.push([t, amount, type]); return amount / 2; };
  life.damageTower(f.runtime, inner, 1000, "physical");
  assert.equal(calls[0][0], guard);
  assert.equal(calls[0][1], 700);
  assert.equal(guard.hp, guardHp - 350);
  life.damageTower(f.runtime, inner, 1e8, "true");
  assert.equal(calls.length, 1);
  assert.equal(inner.hp, hp);
  assert.equal(guard.inPlay, false);
  assert.equal(inner.parenthesisGuard, undefined);
  life.damageTower(f.runtime, inner, 100, "true");
  assert.equal(inner.hp, hp - 100);
  assert.equal("body" in inner, false);
});

test("shared pool lethal damage snapshots all members before removal callbacks mutate the graph", () => {
  const u = tower("u"), b = tower("B", 4), f = fixture({ towers: [u, b] });
  health.syncTowerHealthNetworks(f.runtime.towers);
  assert.equal(u.healthPool, b.healthPool);
  f.runtime.onTowerDamaged = () => {
    f.events.push("damaged");
    life.removeTower(f.runtime, u);
  };
  life.damageTower(f.runtime, b, 1e8, "true");
  assert.deepEqual(f.events, ["damaged", ["removed", u.id], ["removed", b.id]]);
  assert.equal(f.runtime.towers.length, 0);
  assert.equal(f.runtime.occupied.size, 0);
});

test("network merge and split preserve weighted ratios and count u towers rather than levels", () => {
  const a = tower("u", 1), b = tower("u", 5), bridge = tower("B", 2);
  const f = fixture({ towers: [a, bridge, b] });
  health.syncTowerHealthNetworks(f.runtime.towers);
  health.changeTowerHealth(a, -a.healthPool.maxHp / 2);
  health.changeTowerHealth(b, -b.healthPool.maxHp / 4);
  const oldA = a.healthPool, oldB = b.healthPool;
  const fraction = (oldA.hp + oldB.hp) / (oldA.maxHp + oldB.maxHp);
  b.column = 3;
  health.syncTowerHealthNetworks(f.runtime.towers);
  assert.equal(a.healthPool, b.healthPool);
  assert.equal(a.healthPool.linkCount, 2);
  assert.equal(a.healthPool.maxHp, (a.maxHp + b.maxHp + bridge.maxHp) / 2);
  assert.equal(a.healthPool.hp / a.healthPool.maxHp, fraction);
  b.column = 6;
  health.syncTowerHealthNetworks(f.runtime.towers);
  assert.notEqual(a.healthPool, b.healthPool);
  assert.equal(a.healthPool.hp / a.healthPool.maxHp, fraction);
  assert.equal(b.healthPool.hp / b.healthPool.maxHp, fraction);
});

test("removing Unyielding resolves negative-health cascades, including reentry from another battlefield", () => {
  const g = tower("g", 2), b = tower("B", 3);
  const first = fixture({ towers: [g, b] }), secondG = tower("g"), second = fixture({ towers: [secondG] });
  auras.syncUnyieldingAuras(first.runtime.towers);
  life.damageTower(first.runtime, b, b.hp + 100, "true");
  assert.equal(b.hp, -100);
  assert.equal(b.inPlay, true);
  secondG.hp = -1;
  first.runtime.onTowerRemoved = t => {
    first.events.push(t.type);
    life.settleTowerHealth(second.runtime);
  };
  life.removeTower(first.runtime, g);
  assert.deepEqual(first.events.filter(e => typeof e === "string"), ["g", "B"]);
  assert.equal(b.inPlay, false);
  assert.equal(secondG.inPlay, true);
  assert.equal(secondG.unyieldingRatio, .15);
});

test("Zeal source buffers cannot be overwritten by advancing another world", () => {
  const a = [tower("e"), tower("B", 4)], b = [tower("B", 4)];
  const first = auras.towerAuraSources(a), second = auras.towerAuraSources(b);
  assert.notEqual(first, second);
  assert.equal(auras.towerHasZeal(a, a[1], first), true);
  assert.equal(auras.towerHasZeal(b, b[0], second), false);
  a[0].inPlay = false;
  assert.equal(auras.towerAuraSources(a), first);
  assert.equal(auras.towerHasZeal(a, a[1], first), false);
});

test("pure max-health upgrades preserve shared health and negative floors", () => {
  const u = tower("u"), b = tower(), f = fixture({ towers: [u, b] });
  health.syncTowerHealthNetworks(f.runtime.towers);
  const max = u.healthPool.maxHp;
  health.changeTowerHealth(u, -100);
  u.level = 2;
  stats.syncTowerFinalStats(u, { healMaxHpIncrease: true });
  assert.equal(u.healthPool.maxHp, max + u.baseStats.maxHp * .8);
  assert.equal(u.healthPool.hp, u.healthPool.maxHp - 100);
  b.hp = -100;
  b.healthPool = undefined;
  health.changeTowerHealth(b, -10);
  assert.equal(b.hp, -100, "Losing an allowance must not heal negative health");
});

test("equals shared death counts each member once and performs normal split spawns", () => {
  const owner = enemy("equals"), ram = enemy("triangleRam3"), f = fixture({ enemies: [owner, ram] });
  enemyHealth.initializeEnemyHealthLinks(owner, f.runtime.enemies);
  assert.equal(owner.healthPool, ram.healthPool);
  life.damageEnemy(f.runtime, ram, 1e8, "true");
  assert.equal(f.events.filter(e => e === "enemy").length, 2);
  assert.equal(f.runtime.tracker.defeatedWeight, 20);
  assert.equal(owner.inPlay, false);
  assert.equal(ram.inPlay, false);
  assert.deepEqual(f.runtime.enemies.map(e => e.kind), ["triangle3", "triangle3"]);
  assert.ok(f.runtime.enemies.every(e => e.weight === 0 && !("body" in e)));
});

test("ram and mace deaths retain rank, facing, spawn order and environment health multiplier", () => {
  for (const [kind, expected] of [
    ["angelPentagonRam3", ["angelPentagon", "pentagon"]],
    ["hexMace3", ["chargingHexagon", "hexagon"]]
  ]) {
    const unit = enemy(kind), f = fixture({ enemies: [unit], environmentHpMultiplier: 1.7 });
    unit.movementDirection = 1;
    if (unit.maceFacingDirection !== undefined) unit.maceFacingDirection = 1;
    life.damageEnemy(f.runtime, unit, 1e8, "true");
    assert.deepEqual(f.runtime.enemies.map(e => enemyFamily(e.kind)), expected);
    assert.ok(f.runtime.enemies.every(e => enemyRank(e.kind) === 3 && e.movementDirection === 1));
    assert.deepEqual(f.runtime.enemies.map(e => e.x), [unit.x + 18, unit.x - 18]);
    assert.ok(f.runtime.enemies.every(e => e.maxHp === e.baseStats.maxHp * 1.7));
  }
});

test("parentheses release passengers at logical seats with flight, while administrative removal destroys contents", () => {
  const host = enemy("parentheses"), a = enemy(), b = enemy("triangle2");
  host.parenthesisCargo = [a, b];
  for (const p of [a, b]) { p.inPlay = false; p.parenthesisCarrier = host; }
  applyStatusEffect(host, "flying", 6000, 0, 1.5, true);
  const f = fixture({ enemies: [host] });
  life.damageEnemy(f.runtime, host, 1e8, "true");
  assert.deepEqual(f.runtime.enemies, [a, b]);
  assert.ok(a.x > b.x, "The first boarded passenger remains at the rear");
  for (const p of [a, b]) {
    assert.equal(p.parenthesisCarrier, undefined);
    assert.equal(p.lane, host.lane);
    assert.equal(p.y, host.y);
    assert.equal(p.statusEffects.find(e => e.name === "flying").expiresAt, 6000);
  }
  const carrier = enemy("burrowArrow"), nested = enemy("triangleRam"), child = enemy();
  carrier.burrowCargo = [nested]; nested.parenthesisCargo = [child];
  const other = fixture({ enemies: [carrier] }), removed = [];
  other.runtime.presentation = { ...silent, removeEnemy: (e, animate) => removed.push([e, animate]) };
  life.removeEnemy(other.runtime, carrier, false);
  assert.deepEqual(removed, [[child, false], [nested, false], [carrier, false]]);
  assert.equal(other.events.length, 0, "Administrative removal must not award kills or spawn splits");
});

test("burrow death returns stored units without new initialization or loss of status", () => {
  const carrier = enemy("burrowArrow"), a = enemy(), b = enemy("equals");
  carrier.burrowCargo = [a, b];
  for (const p of [a, b]) { p.inPlay = false; p.blockedByTowerId = "old"; p.blockedSince = 1; }
  b.healthLinksInitialized = true;
  applyStatusEffect(a, "power", 5000, 0, 1.3);
  const f = fixture({ enemies: [carrier] });
  life.damageEnemy(f.runtime, carrier, 1e8, "true");
  assert.deepEqual(f.runtime.enemies, [a, b]);
  assert.deepEqual(f.runtime.enemies.map(e => e.x), [carrier.x + 22, carrier.x + 32]);
  assert.equal(a.blockedByTowerId, undefined);
  assert.equal(a.statusEffects[0].expiresAt, 5000);
  assert.equal(b.healthPool, undefined);
  assert.equal(b.healthLinksInitialized, true);
});

test("frozen physical accumulation uses mitigated damage; high flight and invincibility reject hits", () => {
  const unit = enemy("square"), f = fixture({ enemies: [unit] });
  applyStatusEffect(unit, "frozen", 15000, 0);
  const half = unit.maxHp / 2, each = half / 2;
  life.damageEnemy(f.runtime, unit, each + unit.armor, "physical");
  assert.equal(hasStatusEffect(unit, "frozen", 1000), true);
  life.damageEnemy(f.runtime, unit, each + unit.armor, "physical");
  assert.equal(hasStatusEffect(unit, "frozen", 1000), false);
  const hp = unit.hp;
  applyStatusEffect(unit, "invincible", 5000, 0);
  assert.equal(life.damageEnemy(f.runtime, unit, 500, "true"), false);
  unit.statusEffects = []; unit.highFlightUntil = 9999;
  assert.equal(life.damageEnemy(f.runtime, unit, 500, "true"), false);
  assert.equal(unit.hp, hp);
});

test("chevron phase and solar-bomb resistance/depletion work without shapes or display bodies", () => {
  const chevron = enemy("chevronLeader"), f = fixture({ enemies: [chevron] });
  life.damageEnemy(f.runtime, chevron, chevron.maxHp / 2, "true");
  assert.equal(chevron.chevronAssault, true);
  assert.equal(chevron.baseStats.armor, 260);
  const bomb = enemy("solarBomb"), source = tower("A", 1), g = fixture({ enemies: [bomb] });
  const hp = bomb.hp, startX = bomb.x;
  life.damageEnemy(g.runtime, bomb, 1000, "magic", source);
  assert.equal(bomb.hp, hp - 50);
  assert.ok(bomb.x > startX);
  life.damageEnemy(g.runtime, bomb, 1e8, "true");
  assert.equal(bomb.hp, 1);
  assert.equal(bomb.solarBombDepleted, true);
  const depletedX = bomb.x;
  assert.equal(life.damageEnemy(g.runtime, bomb, 1e8, "true", source), false);
  assert.ok(bomb.x > depletedX, "Depleted bombs still bounce before immunity rejects damage");
  assert.equal(g.events.length, 0);
});

test("Boss copies share HP but keep invulnerability independent and reject stale targets", () => {
  const boss = createBossState("octahedron", 0), copy = createBossState("octahedron", 0);
  boss.octahedronCopies = [copy]; copy.invincibleUntil = 9999;
  const f = fixture({ boss }), hp = boss.hp;
  assert.equal(life.damageBoss(f.runtime, 1000, "true", copy), false);
  assert.equal(life.damageBoss(f.runtime, 1000, "true"), true);
  assert.equal(boss.hp, hp - 800);
  assert.equal(copy.hp, boss.hp);
  assert.equal(copy.invincibleUntil, 9999);
  assert.equal(life.damageBoss(f.runtime, 1000, "true", createBossState("octahedron", 0)), false);
});

test("tetrahedron and icosahedron lethal locks preserve phase callbacks and prevent duplicate terminal removal", () => {
  for (const [kind, phase] of [["tetrahedron2", 0], ["icosahedron", 1], ["icosahedron", 3]]) {
    const boss = createBossState(kind, 0), f = fixture({ boss, bossPhaseIndex: phase });
    if (phase === 3) boss.octahedronCopies = [createBossState(kind, 0)];
    life.damageBoss(f.runtime, 1e10, "true");
    assert.equal(boss.hp, 1);
    assert.equal(boss.pendingCriticalSummon, true);
    assert.equal(boss.criticalHpTriggered, true);
    assert.ok(boss.invincibleUntil > f.runtime.battleTime);
    if (phase === 3) assert.equal(boss.octahedronCopies[0].invincibleUntil, 16000);
    assert.equal(life.damageBoss(f.runtime, 1e10, "true"), false);
    f.runtime.battleTime = 1e6;
    f.runtime.onBossDefeated = unit => { f.events.push(["phase", unit.hp]); return true; };
    life.damageBoss(f.runtime, 1e10, "true");
    assert.deepEqual(f.events, [["phase", 0]]);
    assert.equal(f.runtime.boss, boss);
    assert.equal(life.damageBoss(f.runtime, 1e10, "true"), false);
    assert.deepEqual(f.events, [["phase", 0]], "A dead phase cannot trigger defeat callbacks twice");
    // The encounter restores HP when advancing to the next phase.
    boss.hp = boss.maxHp;
    f.runtime.onBossDefeated = () => false;
    life.damageBoss(f.runtime, 1e10, "true");
    assert.equal(f.runtime.boss, null);
    assert.equal(life.damageBoss(f.runtime, 1, "true"), false);
    assert.equal(f.events.filter(e => e === "end").length, 1);
  }
});

test("DEL thresholds immediately shield and expire facing state even without warning presentation", () => {
  const boss = createBossState("del", 0), f = fixture({ boss });
  applyStatusEffect(boss, "reversed", 500, 0);
  life.damageBoss(f.runtime, boss.maxHp * .25, "true");
  assert.equal(boss.delSweep.phase, "warning");
  assert.equal(boss.invincibleUntil, Infinity);
  assert.equal(hasStatusEffect(boss, "reversed", 1000), false);
  assert.equal(life.damageBoss(f.runtime, 1000, "true"), false);
  boss.delSweep.phase = "complete"; boss.invincibleUntil = 0;
  life.damageBoss(f.runtime, boss.maxHp * .25, "true");
  assert.equal(boss.delLaneSweep.phase, "warning");
  assert.equal(boss.invincibleUntil, Infinity);
});

test("T removal clears all projectile families unless its detonation was routed", () => {
  for (const routed of [false, true]) {
    const t = tower("T"), near = { x: t.x, y: t.y }, far = { x: x(12), y: y(0) };
    const f = fixture({ towers: [t], projectiles: [near, far], enemyProjectiles: [near, far], mortarProjectiles: [near, far] });
    f.runtime.onDetonation = target => { assert.equal(target, t); return routed; };
    life.removeTower(f.runtime, t);
    for (const shots of [f.runtime.projectiles, f.runtime.enemyProjectiles, f.runtime.mortarProjectiles]) {
      assert.deepEqual(shots, routed ? [near, far] : [far]);
    }
  }
});

test("real projectile hits, death splitting and saved data continuation match with and without presentation", () => {
  const ram = enemy("triangleRam3"), f = fixture({ enemies: [ram] });
  const initial = f.snapshot();
  const runs = [f, fixture(decodeSaveGraph(initial, () => ({}))), fixture(decodeSaveGraph(initial, () => ({})))];
  let observed = 0;
  runs[1].runtime.presentation = Object.fromEntries(Object.keys(silent).map(key => [key, () => { observed++; }]));
  for (const run of runs) {
    const r = run.runtime;
    const projectileRuntime = {
      ...r, presentation: NO_PROJECTILE_PRESENTATION, createProjectile: createTowerProjectileState,
      createMortar: createMortarProjectileState,
      damageEnemy: (e, amount, type, source) => life.damageEnemy(r, e, amount, type, source),
      damageTower: (t, amount, type) => life.damageTower(r, t, amount, type),
      damageBoss: (amount, type, part) => life.damageBoss(r, amount, type, part)
    };
    const target = r.enemies[0];
    r.projectiles.push(createTowerProjectileState({ type: "bolt", lane: 3, x: target.x, y: target.y,
      speed: 0, damage: 1e6, damageType: "true", hitCount: 5, splashRadius: 0, angleDegrees: 0, maxX: Infinity }));
    updateTowerProjectiles(projectileRuntime, 0);
    assert.equal(target.inPlay, false);
    assert.equal(r.enemies.length, 2);
    for (const e of [...r.enemies]) life.damageEnemy(r, e, 1e6, "true");
  }
  assert.deepEqual(runs[0].snapshot(), runs[1].snapshot());
  assert.deepEqual(runs[0].snapshot(), runs[2].snapshot());
  assert.ok(observed > 0);
  assert.deepEqual(runs[0].events, runs[2].events);
});
