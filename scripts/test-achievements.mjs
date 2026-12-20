import assert from "node:assert/strict";
import { test } from "node:test";
import { createTypeScriptLoader } from "./helpers/load-typescript.mjs";
import { syncAchievements } from "../electron/steam.cjs";

function fixture(values = new Map()) {
  const localStorage = {
    getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key), key: i => [...values.keys()][i] ?? null,
    get length() { return values.size; }
  };
  const load = createTypeScriptLoader({}, { window: { localStorage } });
  const system = load("src/achievements.ts");
  system.initializeAchievements();
  const { BattleProfile } = load("src/battleProfile.ts");
  const earned = () => system.achievementProgress().filter(e => e.earned).map(e => e.id);
  const win = (id, difficulty, flawless = true) =>
    new BattleProfile(true, id, difficulty, false).settle({ outcome: "victory", flawless });
  return { load, system, earned, win, BattleProfile, values };
}

for (const group of ["main", "ascii"]) test(group + ": N9 awards all three tiers together, once", () => {
  const { system, win, earned, values } = fixture();
  const tiers = system.achievementProgress().filter(e => e.group === group);
  const levels = tiers[0].levels;
  assert.equal(levels.length, group === "main" ? 57 : 24);
  assert.ok(!levels.some(id => id.includes("ST") || id.startsWith("IF")));
  const batches = [];
  system.onAchievementsEarned(list => batches.push(list.map(e => e.id)));
  for (const id of levels.slice(0, -1)) win(id, 9);
  assert.ok(!tiers.some(e => earned().includes(e.id)));
  win(levels.at(-1), 9);
  const ids = tiers.map(e => e.id);
  assert.deepEqual(batches.at(-1).filter(id => ids.includes(id)), ids);
  const count = batches.length;
  win(levels[0], 3);
  win(levels[1], 9);
  assert.equal(batches.length, count);
  assert.deepEqual(fixture(values).earned(), earned());
});

test("mixed difficulty uses each stage's best flawless result; chapter clears need no flawless", () => {
  const { system, win, earned } = fixture();
  const levels = system.achievementProgress().find(e => e.group === "ascii").levels;
  for (const id of levels) win(id, 8, id !== "AE-1");
  for (const id of ["ACH_AE", "ACH_AE_EX", "ACH_AE_T", "ACH_AE_LM", "ACH_DEL"]) assert.ok(earned().includes(id));
  assert.ok(!earned().includes("ACH_ASCII_3"));
  win("AE-1", 6);
  assert.deepEqual(earned().filter(id => id.startsWith("ACH_ASCII")), ["ACH_ASCII_3", "ACH_ASCII_5"]);
  win("AE-1", 7);
  assert.ok(earned().includes("ACH_ASCII_7"));
});

test("debug, review unlocks, unlimited mode, replays and losses do not award achievements", () => {
  const { BattleProfile, earned, load, win } = fixture();
  const progress = load("src/progress.ts");
  progress.completeAllLevels();
  progress.unlockAllCards();
  const result = { outcome: "victory", flawless: false };
  new BattleProfile(false, "1-5", 9, false).settle(result);
  new BattleProfile(true, "1-5", 9, false, true).settle(result);
  new BattleProfile(true, "1-5", 9, false).settle({ ...result, outcome: "defeat" });
  const debug = new BattleProfile(true, "1-5", 9, false);
  debug.debugUsed();
  debug.settle(result);
  assert.deepEqual(earned(), []);
  win("1-10", 0, false);
  assert.deepEqual(earned(), ["ACH_CUBE"]);
  new BattleProfile(true, "IF-BE-2", 3, true).defeatedBoss(1);
  assert.deepEqual(earned(), ["ACH_CUBE", "ACH_TETRAHEDRON"]);
});

test("Steam bridge merges live achievements, only activates missing IDs and stores once", () => {
  const active = new Set(["ACH_DEL"]);
  let stores = 0;
  const client = { achievement: { isActivated: id => active.has(id), activate(id) { active.add(id); return true; } },
    stats: { store() { stores++; } } };
  assert.throws(() => syncAchievements(client, ["NOT_REGISTERED"]));
  for (let i = 0; i < 2; i++) {
    assert.deepEqual(syncAchievements(client, ["ACH_MAIN_3", "ACH_MAIN_5"]), ["ACH_DEL", "ACH_MAIN_3", "ACH_MAIN_5"]);
  }
  assert.equal(stores, 1);
});
