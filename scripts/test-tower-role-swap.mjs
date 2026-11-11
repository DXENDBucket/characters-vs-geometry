import assert from "node:assert/strict";
import { test } from "node:test";
import { createTypeScriptLoader } from "./helpers/load-typescript.mjs";
import { load, createRuntime, captureBattleSnapshot } from "./helpers/battle-runtime.mjs";
const { getCardDefinition } = load("src/registry/cardDefinitions.ts");
const { cardUnlockRequirement } = load("src/data/cardUnlocks.ts");
const { isTargetedEffectCardId } = load("src/game/targetedEffectRules.ts");
const { migrateTowerRoles } = load("src/game/towerRoleMigration.ts");
const { encodeSaveGraph, decodeSaveGraph } = load("src/game/saveGraph.ts");
const { restoreBattleData } = load("src/game/restoreBattleData.ts");
const { validateBattleSave } = load("src/game/validateBattleSave.ts");

test("y owns fire ring and unlocks after 3-9; tilde owns extraction after AE-EX-1", () => {
  const y = getCardDefinition("y"), tilde = getCardDefinition("~");
  assert.deepEqual([y.category, y.cost, y.cooldown, y.attackPower, y.attackMultiplier], ["attack", 325, 8000, 300, .25]);
  assert.deepEqual([tilde.category, tilde.cost, tilde.cooldown, tilde.attackPower], ["function", 3250, 120000, 0]);
  assert.equal(cardUnlockRequirement("y"), "3-9"); assert.equal(cardUnlockRequirement("~"), "AE-EX-1");
  assert.equal(isTargetedEffectCardId("y"), false); assert.equal(isTargetedEffectCardId("~"), true);
});

test("tilde adds to the extraction pool and the next affordable deployment consumes it", () => {
  const r = createRuntime(); r.initialize();
  const a = r.deployment.spawnGeneratedTower("A", 3, 4, 10);
  r.targetedEffects.imitate("~", a, 1);
  assert.equal(a.inPlay, false); assert.equal(r.lifecycle.towers.includes(a), false);
  const pool = r.players.shared.extraction;
  assert.equal(pool.value, 250);
  const b = r.deployment.spawnGeneratedTower("A", 3, 5, 2);
  r.targetedEffects.imitate("~", b, 2); assert.equal(pool.value, 325);
  const plan = pool.plan(getCardDefinition("A"));
  assert.deepEqual(plan, { levels: 6, cost: 300, usesPool: true });
  pool.consume(plan); assert.equal(pool.value, 0);
});

test("legacy role migration is idempotent and never rewrites coordinates or player IDs", () => {
  const state = { simulation: { version: 20, participants: [{ id: "y" }], policy: { allowedCards: ["y", "~", "?~"] } },
    selectedCardId: "~", cards: [{ id: "y", readyAt: 250 }], reselection: { cards: [["~", 12], ["y", 15]] },
    actorIds: ["y"], movementAxis: "y", x: 1, y: 8,
    copiedType: "~", imitatedSkills: ["~"], routedSkills: { "~": 100 },
    pipelineSkillContexts: { "~": { level: 2 } }, action: { type: "~", sourceBehaviorType: "~" } };
  const graph = encodeSaveGraph(state, o => ({ kind: Array.isArray(o) ? "array" : "object" }));
  const original = JSON.stringify(graph), migrated = migrateTowerRoles(graph);
  const result = decodeSaveGraph(migrated, () => ({}));
  assert.equal(JSON.stringify(graph), original); assert.equal(migrateTowerRoles(migrated), migrated);
  assert.deepEqual(result.simulation.policy.allowedCards, ["~", "y", "?y"]);
  assert.deepEqual(result.simulation.participants, [{ id: "y" }]); assert.deepEqual(result.actorIds, ["y"]);
  assert.deepEqual(result.cards, [{ id: "~", readyAt: 250 }]);
  assert.deepEqual(result.reselection.cards, [["y", 12], ["~", 15]]);
  assert.equal(result.selectedCardId, "y"); assert.equal(result.copiedType, "y");
  assert.deepEqual(result.imitatedSkills, ["y"]); assert.deepEqual(result.routedSkills, { y: 100 });
  assert.deepEqual(result.pipelineSkillContexts, { y: { level: 2 } });
  assert.equal(result.movementAxis, "y"); assert.equal(result.y, 8);
  assert.equal(result.action.type, "y"); assert.equal(result.action.sourceBehaviorType, "y");
});

test("legacy in-progress fire rings restore as y with their level, strength and charge intact", () => {
  const r = createRuntime("IF-1", ["y", "A"]); r.initialize();
  const fire = r.deployment.spawnGeneratedTower("y", 3, 4, 2);
  fire.skills.fireRing = { sp: 35, spBuffer: 0, activeUntil: 0 };
  r.skills.activateManualSkills([fire], "y", null);
  const graph = captureBattleSnapshot(r.snapshot("y"));
  for (const node of graph.nodes) {
    if (node.data.version === 21) node.data.version = 20;
    if (node.kind === "tower" && node.data.type === "y") node.data.type = "~";
    if (node.data.sourceCardId === "y") node.data.sourceCardId = "~";
    if (node.data.selectedCardId === "y") node.data.selectedCardId = "~";
    if (node.data.id === "y" && "readyAt" in node.data) node.data.id = "~";
  }
  validateBattleSave(graph, r.world.wave);
  const state = restoreBattleData(graph), restored = state.towers.find(t => t.type === "y");
  assert.ok(restored); assert.equal(restored.level, 2);
  assert.deepEqual(restored.fireRing, fire.fireRing); assert.deepEqual(restored.skills.fireRing, fire.skills.fireRing);
  assert.equal(state.selectedCardId, "y"); assert.ok(state.cardDeadlines.some(c => c.id === "y"));
  const storage = new Map();
  const storageLoad = createTypeScriptLoader({}, { window: { localStorage: {
    getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value)
  } } });
  const { writeSurvivalSave, readSurvivalSave, validateSurvivalSave } = storageLoad("src/survivalSaves.ts");
  const save = { version: 1, levelId: "IF-1", savedAt: 1, wave: r.world.wave, difficulty: 3,
    difficultyVersion: load("src/config.ts").DIFFICULTY_VERSION, unlimitedFirepower: false, selectedCards: ["~", "A"], graph };
  assert.equal(writeSurvivalSave(save), true);
  validateSurvivalSave(JSON.parse([...storage.values()][0]));
  const resumed = readSurvivalSave("IF-1");
  assert.deepEqual(resumed.selectedCards, ["y", "A"]); validateSurvivalSave(resumed);
  assert.equal(writeSurvivalSave(resumed), true);
  assert.deepEqual(readSurvivalSave("IF-1"), resumed);
});
