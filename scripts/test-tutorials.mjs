import assert from "node:assert/strict";
import { test } from "node:test";
import { createTypeScriptLoader } from "./helpers/load-typescript.mjs";
import { createRuntime, step, cloneCheckpoint, battleChecksum as runtimeChecksum, load as runtimeLoad } from "./helpers/battle-runtime.mjs";
const load = createTypeScriptLoader();
const { damageLessons, damageRowResult, DAMAGE_DEMONSTRATION_MS } = load("src/game/damageTutorialLessons.ts");
const { createTutorialController } = load("src/game/tutorialRegistry.ts");
const { copyTutorialCheckpoint } = load("src/game/tutorialState.ts");
const { createTowerState } = load("src/game/towerState.ts");
const { BattleEntityIds } = load("src/game/battleEntityIds.ts");
const { cardDefinitions } = load("src/data/cards.ts");
const { battleChecksum } = load("src/game/battleChecksum.ts");

function fixture(kind, saved) {
  const data = saved ? structuredClone(saved) : { towers: [], enemies: [], time: 0, selected: [], tool: "none", ready: 1 };
  const events = [], ids = new BattleEntityIds();
  const model = createTutorialController(kind, {
    getTowers: () => data.towers, getEnemies: () => data.enemies, getBattleTime: () => data.time,
    getToolState: () => ({ eraserMode: data.tool === "erase", autoUpgradeMode: data.tool === "autoUpgrade",
      autoUpgradeEnabled: true, shifterMode: data.tool === "shifter", shifterReadyRatio: data.ready,
      shifterSelection: data.towers.filter(tower => data.selected.includes(tower.entityId)) }),
    spawnWave: spawns => { events.push(spawns); data.enemies.push(...structuredClone(spawns)); },
    combatDemo: {
      prepare: rows => {
        data.towers.length = 0; data.enemies.length = 0;
        for (const row of rows) {
          add(row.card, row.lane, 2).level = row.level;
          data.enemies.push({ kind: row.enemy, lane: row.lane, hp: damageRowResult(row).maxHp });
        }
      },
      start: () => {}, stop: () => {}
    },
    finish: () => events.push("finish")
  });
  const add = (id, lane, column) => {
    const tower = createTowerState(cardDefinitions.find(card => card.id === id), lane, column, data.time, data.towers.length);
    ids.identify("tower", tower); data.towers.push(tower); return tower;
  };
  return { kind, data, events, model, add };
}

function checkpoint(f) {
  const state = JSON.parse(JSON.stringify(f.model.snapshot())), before = f.events.length;
  const restored = fixture(f.kind, f.data);
  restored.model.restore(state);
  assert.equal(f.events.length, before); assert.deepEqual(restored.events, []);
  assert.deepEqual(restored.model.snapshot(), state);
  // A restore derives visual instructions but never runs a lesson transition.
  const copy = copyTutorialCheckpoint({ state, interaction: { tool: f.data.tool, selected: f.data.selected } });
  assert.deepEqual(copy.state, state);
  f.model.update(); restored.model.update();
  assert.deepEqual(restored.model.snapshot(), f.model.snapshot());
  assert.deepEqual(restored.model.presentation, f.model.presentation);
  assert.deepEqual(restored.data, f.data);
  return restored;
}

test("all lesson controllers and their state factories load without engine or DOM stubs", () => {
  for (const kind of ["tutorialBasics", "tutorialPractice", "tutorialTowerTypes", "tutorialAutoUpgrade", "tutorialShifter", "tutorialDamage", "tutorialWords"]) {
    const f = fixture(kind); checkpoint(f);
    assert.ok(f.model.presentation.copy.titleKey);
    const original = f.model.snapshot();
    for (const bad of [{ ...original, version: 2 }, { ...original, kind: "wrong" }, { ...original, extra: true }]) {
      assert.throws(() => f.model.restore(bad), /tutorial/i);
      assert.deepEqual(f.model.snapshot(), original);
    }
    f.model.destroy(); f.model.advance(); assert.deepEqual(f.model.snapshot(), original);
  }
});

test("basic lessons restore between every deployment and wave without spawning twice", () => {
  const f = fixture("tutorialBasics");
  f.model.advance(); checkpoint(f); assert.equal(f.model.step, "producer");
  f.add("X", 1, 1); checkpoint(f); assert.equal(f.model.step, "attacker");
  const a = f.add("A", 3, 2); checkpoint(f); assert.equal(f.model.step, "incomingReady");
  f.model.advance(); checkpoint(f); assert.equal(f.model.step, "firstWave"); assert.equal(f.events.length, 1);
  f.data.enemies.length = 0; checkpoint(f); assert.equal(f.model.step, "defender");
  f.add("B", 3, 5); checkpoint(f); f.model.advance(); checkpoint(f);
  assert.equal(f.model.step, "blockingWave"); assert.equal(f.events.length, 2);
  f.data.enemies.length = 0; checkpoint(f); a.level = 2; checkpoint(f); assert.equal(f.model.step, "reinforce");
  f.add("A", 2, 2); f.add("A", 4, 2); checkpoint(f); f.model.advance(); checkpoint(f);
  assert.equal(f.events[2].length, 3);
  f.data.enemies.length = 0; checkpoint(f); assert.equal(f.model.step, "complete");
  f.model.advance(); assert.equal(f.events.at(-1), "finish");
});

test("F/G lessons retain deleted tower identities and trap arming time across checkpoints", () => {
  const f = fixture("tutorialTowerTypes");
  f.model.advance(); checkpoint(f); f.model.advance(); checkpoint(f);
  const source = f.add("F", 3, 4); checkpoint(f); assert.equal(f.model.step, "fReady");
  f.model.advance(); checkpoint(f); assert.equal(f.events.length, 1);
  f.data.towers.length = 0; checkpoint(f); assert.equal(f.model.step, "fActive");
  assert.equal(f.model.snapshot().fTowerId, source.entityId);
  f.data.enemies.length = 0; checkpoint(f); assert.equal(f.model.step, "deployG");
  const g = f.add("G", 3, 7); checkpoint(f); assert.equal(f.model.step, "armingG");
  f.data.time = g.armedAt - 1; checkpoint(f); assert.equal(f.model.step, "armingG");
  f.data.time = g.armedAt; checkpoint(f); assert.equal(f.model.step, "gReady");
  f.model.advance(); checkpoint(f); f.data.enemies.length = 0; f.data.towers.length = 0;
  checkpoint(f); assert.equal(f.model.step, "complete");
});

test("practice wave gating and all damage demonstrations are explicit checkpoint state", () => {
  const practice = fixture("tutorialPractice"); checkpoint(practice);
  assert.equal(practice.model.usesWaveSchedule, false);
  practice.model.advance(); checkpoint(practice); assert.equal(practice.model.usesWaveSchedule, true);
  const damage = fixture("tutorialDamage"); checkpoint(damage); damage.model.advance();
  for (let index = 0; index < damageLessons.length; index++) {
    checkpoint(damage); assert.equal(damage.model.index, index); assert.equal(damage.model.fired, false);
    damage.model.advance(); checkpoint(damage); assert.equal(damage.model.fired, true);
    const running = damage.model.snapshot(); damage.model.advance(); assert.deepEqual(damage.model.snapshot(), running);
    damage.data.time += DAMAGE_DEMONSTRATION_MS;
    checkpoint(damage); assert.equal(damage.model.snapshot().startedAt, null);
    damage.model.advance();
  }
  checkpoint(damage); damage.model.advance(); assert.deepEqual(damage.events, ["finish"]);
});

test("auto-upgrade lesson references cannot attach to a replacement tower in the same cell", () => {
  const f = fixture("tutorialAutoUpgrade"); f.model.advance();
  const a = f.add("A", 3, 4); f.add("A", 4, 4); checkpoint(f);
  f.data.tool = "autoUpgrade"; checkpoint(f);
  a.autoUpgrade = true; checkpoint(f); a.level = 2; checkpoint(f);
  assert.equal(f.model.step, "controls"); f.model.advance();
  f.data.towers[1].autoUpgrade = true; checkpoint(f); assert.equal(f.model.step, "batchClear");
  for (const tower of f.data.towers) tower.autoUpgrade = false;
  checkpoint(f); f.data.tool = "erase"; checkpoint(f); assert.equal(f.model.step, "erase");
  f.data.towers.shift(); f.add("A", 3, 4);
  checkpoint(f); assert.equal(f.model.step, "complete");
});

test("tutorial checkpoint validation bounds references and includes lesson observations in checksums", () => {
  const valid = { state: { version: 1, kind: "tutorialShifter", step: "multiMove",
    singleTowerId: "tower:1", groupATowerId: "tower:2", groupBTowerId: "tower:3" },
    interaction: { tool: "shifter", selected: ["tower:2", "tower:3"] } };
  copyTutorialCheckpoint(valid);
  const hash = battleChecksum({ tutorial: valid });
  for (const mutate of [c => c.state.step = "complete", c => c.interaction.selected.reverse()]) {
    const changed = structuredClone(valid); mutate(changed);
    assert.notEqual(battleChecksum({ tutorial: changed }), hash);
  }
  for (const mutate of [c => c.state.step = "unknown", c => c.state.groupATowerId = "enemy:2",
    c => c.state.groupBTowerId = {}, c => c.interaction.selected.push("tower:2"), c => c.interaction.extra = 1,
    c => c.state = { version: 1, kind: "tutorialDamage", index: -1, fired: true }]) {
    const invalid = structuredClone(valid); mutate(invalid); assert.throws(() => copyTutorialCheckpoint(invalid));
  }
  const copy = copyTutorialCheckpoint(valid); copy.interaction.selected.length = 0;
  assert.equal(valid.interaction.selected.length, 2);
});

test("damage demonstrations derive their displayed results from actual tower and enemy definitions", () => {
  assert.deepEqual(damageLessons.map(lesson => lesson.rows.map(row => Math.round(damageRowResult(row).perHit))),
    [[300], [40], [100, 400], [300, 80], [400], [500]]);
});

test("live damage lessons use actual volleys, preserve checkpoints and replay without a renderer", () => {
  const runtime = createRuntime("1-T2", ["A", "I"]); runtime.initialize();
  const next = () => runtime.session.submit({ type: "control", actorId: "local", control: { type: "tutorialAdvance" } }, command => runtime.executeCommand(command));
  next();
  for (const [index, lesson] of damageLessons.entries()) {
    assert.equal(runtime.world.tutorial.snapshot().index, index);
    assert.deepEqual(runtime.world.towers.map(t => [t.type, t.level]), lesson.rows.map(row => [row.card, row.level]));
    assert.ok(runtime.world.enemies.every(enemy => enemy.speed === 0 && enemy.hp === enemy.maxHp));
    const before = runtime.world.enemies.map(enemy => enemy.hp);
    next(); step(runtime, 180);
    const restored = cloneCheckpoint(runtime);
    step(runtime, 181); step(restored, 181);
    assert.equal(runtimeChecksum(restored.snapshot("A")), runtimeChecksum(runtime.snapshot("A")), `${lesson.id}: checkpoint continuation`);
    assert.equal(runtime.world.tutorial.snapshot().startedAt, null);
    const damage = runtime.world.enemies.map((enemy, i) => before[i] - enemy.hp);
    assert.ok(damage.every(value => value > 0), `${lesson.id}: real damage must be dealt`);
    if (lesson.id === "magic") assert.equal(damage[1], damage[0] * 4);
    if (lesson.id === "resistance") assert.ok(damage[0] > damage[1] * 3);
    if (lesson.id === "hits") assert.equal(damage[0], 5000);
    next();
  }
  next(); assert.equal(runtime.world.result.outcome, "victory");
  const replay = runtime.session.exportReplay(), { createIndependentBattle } = runtimeLoad("src/game/independentBattle.ts");
  const playback = createIndependentBattle(replay, { playback: replay }); step(playback, replay.endTick);
  assert.equal(runtimeChecksum(playback.snapshot("A")), runtimeChecksum(runtime.snapshot("A")));
});

test("1-T2 sits between 1-3 and 1-4 and replaces prologue damage training", () => {
  const { levelNodes, getLevelConfig } = load("src/data/levels.ts");
  const index = levelNodes.findIndex(node => node.id === "1-3");
  assert.deepEqual(levelNodes.slice(index, index + 3).map(node => node.id), ["1-3", "1-T2", "1-4"]);
  assert.equal(levelNodes.some(node => node.id === "0-6"), false);
  assert.equal(getLevelConfig("1-T2").specialMechanic, "tutorialDamage");
  assert.equal(getLevelConfig("1-T2").unlockAfter, "1-3");
  assert.deepEqual(getLevelConfig("1-T2").enemyKinds, ["circle", "square", "square3", "trapezoid"]);
});

test("word lesson uses live AXE matches, extends the buff and shares E across both directions", () => {
  const { levelNodes, getLevelConfig } = runtimeLoad("src/data/levels.ts");
  const index = levelNodes.findIndex(node => node.id === "1-1");
  assert.deepEqual(levelNodes.slice(index, index + 3).map(node => node.id), ["1-1", "1-T1", "1-2"]);
  assert.equal(getLevelConfig("1-T1").unlockAfter, "1-1");
  const runtime = createRuntime("1-T1", ["A", "X", "E"]); runtime.initialize();
  const expected = value => assert.equal(runtime.world.tutorial.snapshot().step, value);
  const checkpoint = () => {
    const restored = cloneCheckpoint(runtime);
    assert.equal(runtimeChecksum(restored.snapshot("A")), runtimeChecksum(runtime.snapshot("A")));
    step(runtime); step(restored);
    assert.equal(runtimeChecksum(restored.snapshot("A")), runtimeChecksum(runtime.snapshot("A")));
  };
  const send = command => runtime.session.submit(command, value => runtime.executeCommand(value));
  const next = () => { send({ type: "control", actorId: "local", control: { type: "tutorialAdvance" } }); step(runtime); checkpoint(); };
  const deploy = (card, lane, column) => {
    send({ type: "operation", actorId: "local", operation: { type: "deploy", card, cell: { lane, column }, expected: null } });
    step(runtime); checkpoint();
  };
  expected("intro"); checkpoint(); next(); expected("horizontal");
  deploy("A", 3, 2); deploy("X", 3, 3); deploy("E", 3, 4); expected("effect");
  next(); expected("extend"); step(runtime, 610); deploy("A", 3, 7); expected("line");
  assert.ok(Math.abs(runtime.world.towers.find(t => t.column === 7).finalStats.attackPower - 460) < 1e-8);
  next(); expected("vertical"); step(runtime, 610); deploy("A", 1, 4); deploy("X", 2, 4); expected("complete");
  const shared = runtime.world.towers.filter(t => t.type === "E");
  assert.equal(shared.length, 1); assert.equal(shared[0].wordAttackBonus, .15);
  assert.equal(shared[0].finalStats.attackPower, shared[0].baseStats.attackPower * 1.15);
  assert.equal(runtime.world.enemies.length, 0);
  next(); assert.equal(runtime.world.result.outcome, "victory");
  const replay = runtime.session.exportReplay(), { createIndependentBattle } = runtimeLoad("src/game/independentBattle.ts");
  const playback = createIndependentBattle(replay, { playback: replay }); step(playback, replay.endTick);
  assert.equal(runtimeChecksum(playback.snapshot("A")), runtimeChecksum(runtime.snapshot("A")));
});

test("0-2 is a five-wave single-lane practice with unmultiplied flag weight and a fixed loadout", () => {
  const real = createTypeScriptLoader();
  const { levelNodes, getLevelConfig } = real("src/data/levels.ts");
  const { tutorialLoadout } = real("src/game/tutorialRegistry.ts");
  const { waveWeightLimit, waveScheduleAction } = real("src/game/waves.ts");
  const { getDifficultyConfig } = real("src/config.ts");
  const level = getLevelConfig("0-2");
  assert.deepEqual(levelNodes.filter(node => node.id.startsWith("0-")).map(node => node.id),
    ["0-1", "0-2", "0-3", "0-4", "0-5"]);
  assert.equal(level.specialMechanic, "tutorialPractice");
  assert.deepEqual(level.enemyKinds, ["circle", "triangle"]);
  assert.deepEqual(level.spawnLanes, [3]); assert.deepEqual(level.deployableLanes, [3]);
  assert.deepEqual(tutorialLoadout(level.specialMechanic, ["S"]), ["A", "X", "B"]);
  assert.equal(level.totalWaves, 5); assert.equal(level.startingChars, 350);
  assert.deepEqual([1, 2, 3, 4, 5].map(wave => waveWeightLimit(level, getDifficultyConfig(1), wave)), [10, 15, 20, 25, 30]);
  assert.equal(waveScheduleAction(level, 5, null, 1, 999999), "wait");
  assert.equal(waveScheduleAction(level, 5, null, 0, 999999), "complete");
  assert.deepEqual([3, 4, 5].map(id => getLevelConfig(`0-${id}`).specialMechanic),
    ["tutorialTowerTypes", "tutorialAutoUpgrade", "tutorialShifter"]);
});
