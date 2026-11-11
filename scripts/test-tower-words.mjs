import assert from "node:assert/strict";
import { test } from "node:test";
import { load, createRuntime, place, step, cloneCheckpoint, battleChecksum, captureBattleSnapshot } from "./helpers/battle-runtime.mjs";
const { createTowerState } = load("src/game/towerState.ts");
const { getCardDefinition } = load("src/registry/cardDefinitions.ts");
const { findTowerWords, syncTowerWords, towerWordMatches, towerWordCells, wordCardCooldownMultiplier } = load("src/game/towerWords.ts");
const { battleCardTime } = load("src/game/battleLoadout.ts");
const { getTowerSkillState } = load("src/game/skillState.ts");
const { syncTowerTopology, connectTowerTopology } = load("src/game/towerTopology.ts");
const { calculateTowerFinalStats } = load("src/game/unitStatRules.ts");
const { applyStatusEffect, updateTowerStatusEffects } = load("src/game/statusEffects.ts");
const { isWordDiscovered, wordEncyclopediaEntries } = load("src/wordEncyclopedia.ts");
let order = 0;
const tower = (type, lane, column) => createTowerState(getCardDefinition(type), lane, column, 0, ++order);

test("CAST and LINK cover their whole line, deduplicate and clear after removal", () => {
  const towers = [..."CASTCAST"].map((id, col) => tower(id, 1, col));
  towers.push(...[..."LINKLINK"].map((id, col) => tower(id, 3, col)));
  const caster = tower("w", 1, 12), linked = tower("B", 3, 12), outside = tower("B", 4, 12);
  towers.push(caster, linked, outside); syncTowerWords(towers);
  assert.equal(caster.wordSpRecoveryBonus, .3);
  assert.equal(linked.wordOverhealTransfer, true);
  assert.equal(outside.wordSpRecoveryBonus, undefined);
  assert.equal(outside.wordOverhealTransfer, undefined);
  towers[0].nullified = true; towers[4].inPlay = false;
  towers[8].nullified = true; towers[12].inPlay = false;
  syncTowerWords(towers);
  assert.equal(caster.wordSpRecoveryBonus, undefined);
  assert.equal(linked.wordOverhealTransfer, undefined);
});

test("WALL adds HP percentages after upgraded base HP, only for defense forms, with FIFO standby", () => {
  const towers = [..."WALL"].map((id, col) => tower(id, 0, col)), queue = [];
  const b = tower("B", 3, 10), a = tower("A", 4, 10), copy = tower("@", 5, 10);
  b.level = 2; calculateTowerFinalStats(b); b.hp = b.finalStats.maxHp * .4;
  copy.copiedType = "B";
  towers.push(b, a, copy); syncTowerWords(towers, queue); calculateTowerFinalStats(b);
  assert.equal(b.finalStats.maxHp, 6750);
  assert.equal(b.hp, 2700);
  assert.equal(b.baseStats.maxHp, 3000, "Original base remains available to Unyielding");
  assert.equal(a.wordMaxHpBonus, undefined);
  assert.equal(copy.wordMaxHpBonus, .25);
  assert.deepEqual(b.wordPhysicalReduction, { idle: .15, blocking: .3 });
  const standby = [..."WALL"].map((id, col) => tower(id, 6, col)); towers.push(...standby);
  syncTowerWords(towers, queue);
  assert.equal(towerWordMatches(towers).filter(m => m.active).length, 1);
  towers[0].nullified = true; syncTowerWords(towers, queue);
  assert.equal(towerWordMatches(towers).find(m => m.active).origin.lane, 6);
  towers.push(...[..."WORDS"].map((id, col) => tower(id, 2, col)));
  syncTowerWords(towers, queue); calculateTowerFinalStats(b);
  assert.equal(b.wordMaxHpBonus, .25 + 9 * .007);
  assert.ok(Math.abs(b.finalStats.maxHp - 5400 * (1 + .25 + 9 * .007)) < 1e-8);
  assert.ok(Math.abs(b.hp / b.finalStats.maxHp - .4) < 1e-8);
  standby[0].nullified = true; syncTowerWords(towers, queue);
  assert.equal(b.wordPhysicalReduction, undefined);
  assert.equal(b.wordMaxHpBonus, .035);
  copy.copiedType = "A"; syncTowerWords(towers, queue);
  assert.equal(copy.wordPhysicalReduction, undefined);
});

test("LINK transfers actual overflow after CARE once, to the nearest wounded eligible ally", () => {
  const { healTowerWithOverflow } = load("src/game/towerHealthRules.ts");
  const source = tower("B", 3, 3), near = tower("B", 3, 4), far = tower("B", 3, 5);
  const dead = tower("B", 3, 3), nul = tower("B", 3, 3);
  dead.hp = 0; nul.hp = 10; nul.nullified = true;
  source.wordOverhealTransfer = near.wordOverhealTransfer = true;
  source.wordHealingReceivedBonus = near.wordHealingReceivedBonus = .5;
  source.hp -= 50; near.hp -= 100; far.hp -= 500;
  const towers = [source, far, dead, nul, near], visuals = [];
  const presentation = { health() {}, heal: (...point) => visuals.push(point) };
  // 100 * 1.5 heals 50, then 100 overflow * 1.5 heals 100; the final 50 does not hop again.
  assert.equal(healTowerWithOverflow(source, 100, towers, presentation), 150);
  assert.equal(source.hp, source.maxHp); assert.equal(near.hp, near.maxHp);
  assert.equal(far.hp, far.maxHp - 500); assert.equal(visuals.length, 2);
  assert.equal(dead.hp, 0); assert.equal(nul.hp, 10);
  source.wordOverhealTransfer = false;
  assert.equal(healTowerWithOverflow(source, 100, towers, presentation), 0);
});

test("LINK respects & distance and shared pools, without revisiting members of its own pool", () => {
  const { healTowerWithOverflow, changeTowerHealth, syncTowerHealthNetworks } = load("src/game/towerHealthRules.ts");
  const source = tower("B", 3, 3), physicalNear = tower("B", 3, 5), remote = tower("B", 0, 12), swap = tower("&", 3, 4);
  source.wordOverhealTransfer = true; physicalNear.hp -= 1000; remote.hp -= 1000;
  const towers = [source, physicalNear, remote, swap];
  connectTowerTopology(swap, { lane: 0, column: 12 }, towers, 0);
  const presentation = { health() {}, heal() {} };
  healTowerWithOverflow(source, 100, towers, presentation);
  assert.equal(remote.hp, remote.maxHp - 900);
  assert.equal(physicalNear.hp, physicalNear.maxHp - 1000);
  const u = tower("u", 3, 2), member = tower("B", 2, 2); towers.push(u, member);
  syncTowerHealthNetworks(towers);
  assert.equal(source.healthPool, member.healthPool);
  changeTowerHealth(source, -20);
  assert.equal(healTowerWithOverflow(source, 100, towers, presentation), 100);
  assert.equal(source.healthPool.hp, source.healthPool.maxHp);
  assert.equal(remote.hp, remote.maxHp - 820);
});

test("CAST LINK WALL modifiers survive wire checkpoints with deterministic continuation", () => {
  const runtime = createRuntime(); runtime.initialize();
  for (const [lane, word] of [[0, "CAST"], [2, "LINK"], [4, "WALL"]]) {
    for (const [column, id] of [...word].entries()) runtime.deployment.spawnGeneratedTower(id, lane, column, 1);
  }
  runtime.deployment.spawnGeneratedTower("B", 6, 12, 2); runtime.board.refresh();
  const restored = cloneCheckpoint(runtime, undefined, true);
  assert.equal(restored.world.towers.find(t => t.lane === 0).wordSpRecoveryBonus, .3);
  assert.equal(restored.world.towers.find(t => t.lane === 2).wordOverhealTransfer, true);
  assert.deepEqual(restored.world.towers.find(t => t.type === "B").wordPhysicalReduction, { idle: .15, blocking: .3 });
  for (const battle of [runtime, restored]) step(battle, 120);
  assert.equal(battleChecksum(captureBattleSnapshot(runtime.snapshot("A"))), battleChecksum(captureBattleSnapshot(restored.snapshot("A"))));
});

test("Charset standby formations activate FIFO and rebuilt formations rejoin the end", () => {
  const towers = [], queue = [];
  const add = lane => { const group = [..."CHARSET"].map((id, col) => tower(id, lane, col)); towers.push(...group); syncTowerWords(towers, queue); return group; };
  const activeLane = () => towerWordMatches(towers).find(match => match.active)?.origin.lane;
  const first = add(6), second = add(3); add(0);
  assert.equal(activeLane(), 6);
  assert.equal(queue.length, 3);
  assert.equal(wordCardCooldownMultiplier(towers), 1.3);
  second[0].nullified = true; syncTowerWords(towers, queue);
  second[0].nullified = false; syncTowerWords(towers, queue);
  first[0].inPlay = false; syncTowerWords(towers, queue);
  assert.equal(activeLane(), 0);
  towers.find(t => t.lane === 0).inPlay = false; syncTowerWords(towers, queue);
  assert.equal(activeLane(), 3);
  second[0].inPlay = false; syncTowerWords(towers, queue);
  assert.equal(wordCardCooldownMultiplier(towers), 1);
  assert.deepEqual(queue, []);
});

test("Charset accelerates all card clocks before c and preserves its FIFO queue through wire checkpoints", () => {
  const runtime = createRuntime(); runtime.initialize();
  for (const lane of [6, 3, 0]) {
    for (const [col, id] of [..."CHARSET"].entries()) runtime.deployment.spawnGeneratedTower(id, lane, col, 1);
    runtime.board.refresh();
  }
  const c = runtime.deployment.spawnGeneratedTower("c", 2, 10, 1);
  getTowerSkillState(c, "clock").activeUntil = 10000;
  runtime.board.refresh(); step(runtime);
  const world = runtime.world;
  assert.ok(Math.abs(world.baseCardTime / world.battleTime - 1.3) < 1e-8);
  assert.ok(Math.abs(world.cardTime / world.battleTime - 2.6) < 1e-8);
  for (const id of ["c", "m"]) assert.equal(battleCardTime(getCardDefinition(id), world), world.baseCardTime);
  assert.equal(battleCardTime(getCardDefinition("A"), world), world.cardTime);
  assert.equal(towerWordMatches(world.towers).find(match => match.active).origin.lane, 6);
  const restored = cloneCheckpoint(runtime, undefined, true);
  assert.deepEqual(restored.world.wordActivationOrder, world.wordActivationOrder);
  for (const battle of [runtime, restored]) {
    assert.equal(towerWordMatches(battle.world.towers).find(match => match.active).origin.lane, 6);
    battle.world.towers.find(t => t.type === "C" && t.lane === 6).nullified = true;
    battle.board.refresh();
    assert.equal(towerWordMatches(battle.world.towers).find(match => match.active).origin.lane, 3);
    step(battle, 60);
  }
  assert.equal(battleChecksum(captureBattleSnapshot(runtime.snapshot("A"))), battleChecksum(captureBattleSnapshot(restored.snapshot("A"))));
});

test("words recognize all eight straight directions with mixed case and affect the entire line", () => {
  for (const [dl, dc] of [[0,1],[0,-1],[1,0],[-1,0],[1,1],[1,-1],[-1,1],[-1,-1]]) {
    const towers = [tower("a", 3, 6), tower("X", 3+dl, 6+dc), tower("e", 3+2*dl, 6+2*dc), tower("V", 3-dl, 6-dc)];
    assert.equal(findTowerWords(towers).length, 1);
    syncTowerWords(towers);
    assert.ok(towers.every(tower => tower.wordAttackBonus === .15));
    const cells = towerWordCells(findTowerWords(towers)[0]);
    assert.equal(cells.length, dl === 0 ? 13 : 7);
  }
});

test("gaps, bends, NUL, transients and copied ASCII glyphs do not form words", () => {
  const towers = [tower("A", 3, 2), tower("X", 3, 3), tower("E", 3, 4)];
  for (const changes of [{ column: 5 }, { lane: 2 }, { nullified: true }, { transient: true }, { inPlay: false }, { type: "@", copiedType: "X" }]) {
    const old = { ...towers[1] }; Object.assign(towers[1], changes);
    assert.equal(findTowerWords(towers).length, 0);
    for (const key of Object.keys(changes)) if (!(key in old)) delete towers[1][key];
    Object.assign(towers[1], old);
  }
});

test("crossing or repeated AXE formations grant one bonus per target, additive with Power", () => {
  const towers = [tower("A", 3, 2), tower("X", 3, 3), tower("E", 3, 4),
    tower("A", 2, 3), tower("E", 4, 3), tower("V", 3, 9), tower("V", 0, 0)];
  assert.equal(findTowerWords(towers).length, 2);
  syncTowerWords(towers);
  assert.equal(towers[1].wordAttackBonus, .15);
  assert.equal(towers[4].wordAttackBonus, .15);
  assert.equal(towers[5].wordAttackBonus, .15);
  assert.equal(towers[6].wordAttackBonus, undefined);
  applyStatusEffect(towers[0], "power", 100, 0);
  calculateTowerFinalStats(towers[0]);
  assert.ok(Math.abs(towers[0].finalStats.attackPower - towers[0].baseStats.attackPower * 1.45) < 1e-8);
  updateTowerStatusEffects(towers[0], 100);
  assert.equal(towers[0].finalStats.attackPower, towers[0].baseStats.attackPower * 1.15);
});

test("limited words choose a deterministic formation and retain inactive matches", () => {
  const towers = [tower("A", 4, 2), tower("X", 4, 3), tower("E", 4, 4), tower("A", 1, 2), tower("X", 1, 3), tower("E", 1, 4)];
  const definitions = [{ word: "AXE", maxActive: 1, attackBonus: .15 }];
  const matches = findTowerWords(towers, definitions);
  assert.deepEqual(matches.map(match => [match.origin.lane, match.active]), [[1, true], [4, false]]);
  assert.deepEqual(findTowerWords([...towers].reverse(), definitions).map(match => [match.origin.lane, match.active]), [[1, true], [4, false]]);
});

test("topology uses logical tower cells and derived caches refresh after movement/removal", () => {
  const towers = [tower("A", 3, 2), tower("X", 3, 3), tower("E", 0, 0), tower("&", 3, 4)];
  syncTowerTopology(towers);
  assert.equal(towerWordMatches(towers).length, 0);
  connectTowerTopology(towers[3], { lane: 0, column: 0 }, towers, 0);
  assert.equal(towerWordMatches(towers).length, 1);
  const cached = towerWordMatches(towers); assert.equal(towerWordMatches(towers), cached);
  towers[0].column = 1;
  assert.equal(towerWordMatches(towers).length, 0);
  syncTowerWords(towers); assert.ok(towers.every(t => t.wordAttackBonus === undefined));
});

test("mapped word outlines separate A from adjacent XE without enclosing empty cells or drawing their shared edge", () => {
  const towers = [tower("A", 3, 2), tower("&", 3, 3), tower("&", 3, 4), tower("X", 1, 8), tower("E", 1, 9)];
  connectTowerTopology(towers[1], { lane: 1, column: 8 }, towers, 0);
  connectTowerTopology(towers[2], { lane: 1, column: 9 }, towers, 1);
  syncTowerWords(towers);
  const matches = towerWordMatches(towers);
  assert.equal(matches.length, 1);
  const { cellBoundaryEdges } = load("src/render/cellOutline.ts");
  const edges = cellBoundaryEdges(matches[0].towers);
  assert.equal(edges.length, 10, "A has four outer edges; XE together have six");
  assert.equal(edges.some(({ from, to }) => from.column === 9 && to.column === 9), false);
  const { BOARD_X, BOARD_Y, CELL_WIDTH, CELL_HEIGHT } = load("src/config.ts");
  const lines = [];
  const graphic = { setDepth() { return this; }, setName() { return this; }, setPosition() { return this; },
    setRotation() { return this; }, clear() { lines.length = 0; return this; }, lineStyle() { return this; },
    lineBetween(...line) { lines.push(line); return this; } };
  const scene = { add: { graphics: () => graphic }, events: { once() {} }, tweens: { addCounter() {} } };
  load("src/render/towerWords.ts").syncTowerWordVisuals(scene, towers, 100);
  assert.ok(lines.length > 0);
  for (const [x1, y1, x2, y2] of lines) {
    const x = ((x1 + x2) / 2 - BOARD_X) / CELL_WIDTH, y = ((y1 + y2) / 2 - BOARD_Y) / CELL_HEIGHT;
    assert.ok(edges.some(({ from, to }) => Math.abs((x - from.column) * (to.lane - from.lane) -
      (y - from.lane) * (to.column - from.column)) < 1e-8 && x >= Math.min(from.column, to.column) &&
      x <= Math.max(from.column, to.column) && y >= Math.min(from.lane, to.lane) && y <= Math.max(from.lane, to.lane)));
  }
});

test("encyclopedia discovery accepts either case for each letter and does not gate matching", () => {
  assert.equal(isWordDiscovered("AXE", id => ["A", "x", "E"].includes(id)), true);
  assert.equal(isWordDiscovered("AXE", id => ["A", "X"].includes(id)), false);
  assert.deepEqual(wordEncyclopediaEntries().map(entry => entry.word), ["AXE", "CARE", "CAST", "CHAIN", "Charset", "FIRE", "ICE", "LINK", "RISK", "WALL", "Words"]);
});

test("Words counts its own letters, overlapping formations and standby globals without stacking itself", () => {
  const towers = [], queue = [];
  const add = (word, lane) => {
    const group = [...word].map((id, col) => tower(id, lane, col));
    towers.push(...group); syncTowerWords(towers, queue); return group;
  };
  const first = add("Words", 6), second = add("WORDS", 5);
  add("Charset", 0); add("Charset", 1);
  // Two AXEs share X: three letters apiece, not five unique cells.
  towers.push(tower("A", 2, 9), tower("X", 3, 9), tower("E", 4, 9), tower("A", 3, 8), tower("E", 3, 10));
  const receiver = tower("B", 3, 12); towers.push(receiver);
  syncTowerWords(towers, queue); calculateTowerFinalStats(receiver);
  assert.equal(receiver.wordMaxHpBonus, 30 * .007);
  assert.ok(Math.abs(receiver.wordAttackBonus - (.15 + 30 * .007)) < 1e-10);
  assert.equal(towerWordMatches(towers).filter(m => m.definition.word === "Words" && m.active).length, 1);
  assert.equal(towerWordMatches(towers).find(m => m.definition.word === "Words" && m.active).towers[0], first[0]);
  first[0].inPlay = false; syncTowerWords(towers, queue);
  assert.equal(towerWordMatches(towers).find(m => m.definition.word === "Words" && m.active).towers[0], second[0]);
  assert.equal(receiver.wordMaxHpBonus, 25 * .007);
  second[0].nullified = true; syncTowerWords(towers, queue);
  assert.equal(receiver.wordMaxHpBonus, undefined);
  assert.equal(receiver.wordAttackBonus, .15);
});

test("Words caps its own ATK and HP at 50%, without capping other words", () => {
  const towers = [..."WORDS"].map((id, col) => tower(id, 0, col));
  for (let lane = 1; lane < 7; lane++) {
    for (const [column, id] of [..."AXEAXEAXEAXE"].entries()) towers.push(tower(id, lane, column));
  }
  syncTowerWords(towers);
  const target = towers.find(t => t.lane === 1);
  assert.ok(towerWordMatches(towers).reduce((sum, m) => sum + m.towers.length, 0) > 72);
  assert.equal(target.wordMaxHpBonus, .5);
  assert.equal(target.wordAttackBonus, .65);
});

test("Words health changes preserve ratios, including negative HP, and do not replace normal upgrade healing", () => {
  const { syncTowerFinalStats } = load("src/game/unitStatRules.ts");
  const target = tower("B", 3, 10), negative = tower("B", 4, 10);
  target.hp = target.maxHp * .4; negative.hp = -negative.maxHp * .05;
  const towers = [..."WORDS"].map((id, col) => tower(id, 0, col));
  towers.push(target, negative);
  const refresh = () => { syncTowerWords(towers); for (const t of towers) syncTowerFinalStats(t); };
  const ratio = t => t.hp / t.maxHp;
  refresh();
  assert.ok(Math.abs(ratio(target) - .4) < 1e-10);
  assert.ok(Math.abs(ratio(negative) + .05) < 1e-10);
  assert.equal(target.maxHp, target.baseStats.maxHp * 1.035);
  const before = target.hp, previousMax = target.maxHp;
  target.level = 2; syncTowerFinalStats(target, { healMaxHpIncrease: true });
  assert.ok(Math.abs(target.hp - (before + target.maxHp - previousMax)) < 1e-8);
  const upgradedRatio = ratio(target);
  towers[0].nullified = true; refresh();
  assert.ok(Math.abs(ratio(target) - upgradedRatio) < 1e-10);
  assert.ok(Math.abs(ratio(negative) + .05) < 1e-10);
  towers[0].nullified = false; refresh(); refresh();
  assert.ok(Math.abs(ratio(target) - upgradedRatio) < 1e-10);
});

test("Words preserves shared health ratios while formations and topology change", () => {
  const { changeTowerHealth } = load("src/game/towerHealthRules.ts");
  const runtime = createRuntime(); runtime.initialize();
  const u = runtime.deployment.spawnGeneratedTower("u", 3, 9, 1);
  const b = runtime.deployment.spawnGeneratedTower("B", 3, 10, 2);
  runtime.board.refresh(); changeTowerHealth(b, -b.healthPool.maxHp * .6);
  const baseline = b.healthPool.maxHp;
  for (const [col, id] of [..."WORDS"].entries()) runtime.deployment.spawnGeneratedTower(id, 0, col, 1);
  runtime.board.refresh();
  assert.ok(Math.abs(b.healthPool.hp / b.healthPool.maxHp - .4) < 1e-10);
  assert.ok(Math.abs(b.healthPool.maxHp - baseline * 1.035) < 1e-8);
  const first = runtime.world.towers.find(t => t.type === "W");
  first.nullified = true; runtime.board.refresh();
  assert.ok(Math.abs(b.healthPool.maxHp - baseline) < 1e-8);
  assert.ok(Math.abs(u.hp / u.maxHp - .4) < 1e-10);
  first.nullified = false; runtime.board.refresh();
  b.column = 12; runtime.board.refresh();
  assert.equal(b.healthPool, undefined);
  assert.ok(Math.abs(b.hp / b.maxHp - .4) < 1e-10);
});

test("Words bonuses and HP survive wire checkpoints and continue deterministically", () => {
  const runtime = createRuntime(); runtime.initialize();
  for (const [col, id] of [..."WORDS"].entries()) runtime.deployment.spawnGeneratedTower(id, 0, col, 1);
  runtime.board.refresh();
  const source = runtime.world.towers[0];
  const { changeTowerHealth } = load("src/game/towerHealthRules.ts");
  changeTowerHealth(source, -source.maxHp * .3);
  const restored = cloneCheckpoint(runtime, undefined, true);
  assert.equal(restored.world.towers[0].wordMaxHpBonus, .035);
  assert.equal(restored.world.towers[0].hp, source.hp);
  for (const battle of [runtime, restored]) {
    battle.world.towers[0].nullified = true; battle.board.refresh(); step(battle, 60);
    battle.world.towers[0].nullified = false; battle.board.refresh(); step(battle, 60);
  }
  assert.equal(battleChecksum(captureBattleSnapshot(runtime.snapshot("A"))), battleChecksum(captureBattleSnapshot(restored.snapshot("A"))));
});

test("crossing FIRE lines grant one burn, and moving a source outside removes the effect", () => {
  const towers = [..."FIRE"].map((id, column) => tower(id, 3, column));
  towers.push(tower("F", 1, 2), tower("I", 2, 2), tower("E", 4, 2), tower("A", 6, 2));
  syncTowerWords(towers);
  assert.equal(towerWordMatches(towers).length, 2);
  assert.deepEqual(towers[2].wordBurning, { ratio: .1, duration: 5000 });
  assert.deepEqual(towers.at(-1).wordBurning, { ratio: .1, duration: 5000 });
  towers.at(-1).column = 8; syncTowerWords(towers);
  assert.equal(towers.at(-1).wordBurning, undefined);
});

test("repeated CHAIN words grant one bounce modifier, with line scope and removal", () => {
  const towers = [..."CHAINCHAIN"].map((id, column) => tower(id, 3, column));
  const outside = tower("A", 4, 12); towers.push(outside);
  syncTowerWords(towers);
  assert.equal(towers[2].wordChainOnHit, .75);
  assert.equal(outside.wordChainOnHit, undefined);
  towers[0].inPlay = false; towers[5].inPlay = false; syncTowerWords(towers);
  assert.equal(towers[2].wordChainOnHit, undefined);
});

test("FIRE and its independent burn timers survive checkpoints with deterministic continuation", () => {
  const runtime = createRuntime(); runtime.initialize();
  for (const [column, id] of [..."FIRE"].entries()) runtime.deployment.spawnGeneratedTower(id, 3, column, 1);
  runtime.board.refresh();
  runtime.spawnEnemy({ kind: "trapezoid", lane: 3, x: 1000, waveNumber: 1, waveWeight: 70, time: 0, finalDamageReduction: 0 });
  const { damageEnemy } = load("src/game/unitLifecycle.ts");
  damageEnemy(runtime.lifecycle, runtime.world.enemies[0], 1000, "true", runtime.world.towers[1]);
  step(runtime, 30);
  const restored = cloneCheckpoint(runtime, undefined, true);
  assert.deepEqual(restored.world.enemies[0].statusEffects, runtime.world.enemies[0].statusEffects);
  for (let i = 0; i < 240; i++) { step(runtime); step(restored); }
  assert.equal(battleChecksum(captureBattleSnapshot(runtime.snapshot("A"))), battleChecksum(captureBattleSnapshot(restored.snapshot("A"))));
});

test("RISK halves armor and MR, adds ATK with AXE and Power, and repeated words do not stack", () => {
  const towers = [..."RISKAXERISK"].map((id, column) => tower(id, 3, column));
  const defender = tower("O", 3, 12), outside = tower("O", 4, 12);
  towers.push(defender, outside); syncTowerWords(towers);
  for (const unit of towers) calculateTowerFinalStats(unit);
  assert.equal(towers[0].wordAttackBonus, .65);
  assert.equal(defender.finalStats.armor, defender.baseStats.armor * .5);
  assert.equal(defender.finalStats.magicResistance, defender.baseStats.magicResistance * .5);
  assert.equal(outside.finalStats.armor, outside.baseStats.armor);
  applyStatusEffect(towers[1], "power", 1000, 0);
  calculateTowerFinalStats(towers[1]);
  assert.ok(Math.abs(towers[1].finalStats.attackPower / towers[1].baseStats.attackPower - 1.95) < 1e-8);
  towers[0].inPlay = false; towers[7].inPlay = false; syncTowerWords(towers);
  calculateTowerFinalStats(defender);
  assert.equal(defender.finalStats.armor, defender.baseStats.armor);
  assert.equal(defender.finalStats.magicResistance, defender.baseStats.magicResistance);
  assert.equal(defender.wordAttackBonus, .15);
});

test("CARE boosts the healed recipient once, including shared HP, without amplifying damage or upgrade HP", () => {
  const { changeTowerHealth, syncTowerHealthNetworks } = load("src/game/towerHealthRules.ts");
  const { syncTowerFinalStats } = load("src/game/unitStatRules.ts");
  const towers = [..."CARE"].map((id, column) => tower(id, 3, column));
  const target = tower("B", 3, 9); towers.push(target);
  syncTowerWords(towers);
  const max = target.maxHp;
  assert.equal(changeTowerHealth(target, -600), -600);
  assert.equal(changeTowerHealth(target, 100), 150);
  target.level = 2; syncTowerFinalStats(target, { healMaxHpIncrease: true });
  assert.equal(target.hp, max - 450 + max * .8);
  assert.equal(changeTowerHealth(target, 100000), 450);
  const u = tower("u", 3, 6), covered = tower("B", 3, 7), outside = tower("B", 2, 6);
  towers.push(u, covered, outside); syncTowerWords(towers); syncTowerHealthNetworks(towers);
  assert.equal(covered.healthPool, outside.healthPool);
  changeTowerHealth(covered, -1000);
  assert.equal(changeTowerHealth(covered, 100), 150);
  assert.equal(changeTowerHealth(outside, 100), 100);
  towers[0].inPlay = false; syncTowerWords(towers);
  assert.equal(changeTowerHealth(covered, 100), 100);
});

test("new word modifiers and ICE status survive wire checkpoints", () => {
  const runtime = createRuntime(); runtime.initialize();
  for (const [lane, word] of [[0, "CARE"], [2, "RISK"], [4, "ICE"], [6, "CHAIN"]]) {
    for (const [column, id] of [...word].entries()) runtime.deployment.spawnGeneratedTower(id, lane, column, 1);
  }
  runtime.board.refresh();
  runtime.spawnEnemy({ kind: "trapezoid", lane: 4, x: 1000, waveNumber: 1, waveWeight: 70, time: 0, finalDamageReduction: 0 });
  const { damageEnemy } = load("src/game/unitLifecycle.ts");
  damageEnemy(runtime.lifecycle, runtime.world.enemies[0], 100, "true", runtime.world.towers.find(t => t.lane === 4));
  const restored = cloneCheckpoint(runtime, undefined, true);
  assert.equal(restored.world.enemies[0].statusEffects[0].name, "stasis");
  assert.equal(restored.world.towers.find(t => t.lane === 0).wordHealingReceivedBonus, .5);
  assert.equal(restored.world.towers.find(t => t.lane === 2).wordArmorBonus, -.5);
  assert.equal(restored.world.towers.find(t => t.lane === 6).wordChainOnHit, .75);
  for (let i = 0; i < 120; i++) { step(runtime); step(restored); }
  assert.equal(battleChecksum(captureBattleSnapshot(runtime.snapshot("A"))), battleChecksum(captureBattleSnapshot(restored.snapshot("A"))));
});

test("actual deployment and checkpoint restoration preserve word bonuses and deterministic battle", () => {
  const runtime = createRuntime("1-9", ["A", "X", "E"]);
  runtime.initialize(); runtime.world.chars = 10000;
  const a = place(runtime, "A", 3, 2); place(runtime, "X", 3, 3); place(runtime, "E", 3, 4);
  assert.equal(a.wordAttackBonus, .15);
  const restored = cloneCheckpoint(runtime);
  assert.equal(restored.world.towers[0].wordAttackBonus, .15);
  for (let i = 0; i < 120; i++) { step(runtime); step(restored); }
  assert.equal(battleChecksum(captureBattleSnapshot(runtime.snapshot("A"))), battleChecksum(captureBattleSnapshot(restored.snapshot("A"))));
});

test("recorded word construction replays with the same damage and state", () => {
  const runtime = createRuntime("1-9", ["A", "X", "E"]); runtime.initialize();
  for (const [column, card] of [[2, "A"], [3, "X"], [4, "E"]]) {
    runtime.session.submit({ type: "operation", actorId: "local", operation: {
      type: "deploy", card, cell: { lane: 3, column }, expected: null
    } }, command => runtime.executeCommand(command));
  }
  assert.equal(runtime.world.towers.length, 3);
  step(runtime, 1300);
  const replay = runtime.session.exportReplay();
  const { createIndependentBattle } = load("src/game/independentBattle.ts");
  const playback = createIndependentBattle(replay, { playback: replay });
  step(playback, replay.endTick);
  assert.equal(battleChecksum(captureBattleSnapshot(runtime.snapshot("A"))), battleChecksum(captureBattleSnapshot(playback.snapshot("A"))));
});
