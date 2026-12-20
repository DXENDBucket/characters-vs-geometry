import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createTypeScriptLoader } from "./helpers/load-typescript.mjs";

// No player profile, browser storage or Steam Cloud data is used.
function sandbox() {
  const values = new Map();
  const localStorage = {
    get length() { return values.size; },
    key: i => [...values.keys()][i] ?? null,
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key)
  };
  return createTypeScriptLoader({}, { window: { localStorage } });
}

const source = sandbox();
const progress = source("src/progress.ts");
progress.completeAllLevels();
progress.unlockAllCards();
const text = source("src/saveArchive.ts").exportSaveArchive();
assert.deepEqual(Object.keys(JSON.parse(text).entries), ["characters-vs-geometry-progress-v1"]);

const target = sandbox();
target("src/saveArchive.ts").importSaveArchive(text);
const restored = target("src/progress.ts");
const summary = restored.getProgressSummary();
assert.equal(summary.completedLevels, summary.totalLevels);
assert.equal(summary.unlockedCards, summary.totalCards);
assert.equal(summary.unlockedCardSlots, summary.totalCardSlots);
for (const { id } of target("src/data/levels.ts").levelNodes) {
  assert.ok(restored.isLevelUnlocked(id), `Locked after import: ${id}`);
}

const directory = new URL("../release/steam-review/", import.meta.url);
mkdirSync(directory, { recursive: true });
const file = new URL("Charset-review.json", directory);
writeFileSync(file, text);
console.log("Verified review save:", fileURLToPath(file), summary);
