import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createTypeScriptLoader } from "./helpers/load-typescript.mjs";

const { campaignOpening, storyDefinitions } = createTypeScriptLoader()("src/data/story.ts");

test("dated stories follow the established chronology", () => {
  assert.deepEqual(Object.fromEntries(Object.values(storyDefinitions).map(({ id, date }) =>
    [id, date && [date.year, date.month]])), {
    "1-ST1": [3536, 11], "2-ST1": [3537, 1], "3-ST1": [3537, 3], "4-ST1": [3537, 6], "5-ST1": [3537, 10],
    "AE-ST1": [3538, 6], "AE-EX-ST1": undefined
  });
});

test("the opening has its own non-combat node before 1-1", () => {
  const { getLevelConfig, levelNodes } = createTypeScriptLoader()("src/data/levels.ts");
  const story = getLevelConfig(campaignOpening.id);
  assert.equal(story.id, "1-ST1");
  assert.equal(story.story, "campaignOpening");
  assert.deepEqual(story.enemyKinds, []);
  assert.equal(story.totalWaves, 0);
  const index = levelNodes.findIndex(node => node.id === story.id);
  assert.equal(levelNodes[index + 1].id, "1-1");
  assert.equal(getLevelConfig("1-1").story, undefined);
});

for (const [storyName, chapter, prerequisite] of [
  ["chapterTwo", "2", "1-10"], ["chapterThree", "3", "2-10"], ["chapterFour", "4", "3-10"], ["chapterFive", "5", "4-10"],
  ["symbolDomainOpening", "AE", "4-10"], ["symbolCapitalStory", "AE-EX", "AE-10"]
])
test(`chapter ${chapter} has a separate story without blocking combat`, () => {
  const load = createTypeScriptLoader();
  const { levelNodes, getLevelConfig } = load("src/data/levels.ts");
  const p = load("src/progress.ts");
  const id = `${chapter}-ST1`;
  const level = getLevelConfig(id);
  assert.equal(level.story, storyName);
  assert.equal(storyDefinitions[level.story].id, level.id);
  assert.equal(level.unlockAfter, prerequisite);
  assert.deepEqual(level.enemyKinds, []);
  assert.equal(level.totalWaves, 0);
  const index = levelNodes.findIndex(node => node.id === level.id);
  assert.equal(levelNodes[index + 1].id, `${chapter}-1`);
  assert(!p.isLevelUnlocked(id));
  if (chapter === "AE-EX") p.completeLevel("4-10");
  p.completeLevel(prerequisite);
  assert(p.isLevelUnlocked(id));
  assert(p.isLevelUnlocked(`${chapter}-1`));
  assert(!p.isLevelCompleted(id));
  const before = p.getProgressSummary();
  p.completeLevel(id);
  assert.deepEqual(p.getProgressSummary(), before);
});

test("reading is saved but does not gate combat or affect completion ratings", () => {
  const entries = new Map();
  const load = createTypeScriptLoader({}, { window: { localStorage: {
    getItem: key => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, value)
  } } });
  const p = load("src/progress.ts");
  const { levelNodesForChapter } = load("src/data/chapters.ts");
  const { getLevelConfig } = load("src/data/levels.ts");
  assert(!p.isLevelUnlocked("1-ST1"));
  for (const node of levelNodesForChapter("0")) p.completeLevel(node.id);
  assert(p.isLevelUnlocked("1-ST1"));
  assert(p.isLevelUnlocked("1-1"));
  const before = p.getProgressSummary();
  p.completeLevel("1-ST1", { difficulty: 9, flawless: true });
  assert(p.isLevelCompleted("1-ST1"));
  assert.equal(p.bestFlawlessDifficulty("1-ST1"), undefined);
  assert.deepEqual(p.getProgressSummary(), before);
  const reload = createTypeScriptLoader({}, { window: { localStorage: { getItem: key => entries.get(key) ?? null } } });
  assert(reload("src/progress.ts").isLevelCompleted("1-ST1"));
  // Existing saves with every combat operation cleared need not replay the new story.
  entries.clear(); p.reloadProgress();
  for (const node of [...levelNodesForChapter("0"), ...levelNodesForChapter("1")]) {
    if (!getLevelConfig(node.id).story) p.completeLevel(node.id, { difficulty: 3, flawless: true });
  }
  assert(p.isChapterCompleted("1"));
  assert(p.isLevelUnlocked("2-1"));
  assert.equal(p.flawlessSummaryForChapters(["1"]).difficulty, 3);
});

for (const story of Object.values(storyDefinitions)) test(`${story.id}: comic panels stay within the page and do not overlap`, () => {
  assert.equal(story.panels.length, 4);
  for (const a of story.panels) {
    assert(a.x >= 64 && a.y >= 132);
    assert(a.x + a.width <= 1216 && a.y + a.height <= 628);
    for (const b of story.panels) {
      if (a === b) continue;
      assert(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y);
    }
  }
});

test("all supported languages have the full opening and navigation", () => {
  const { languages } = JSON.parse(readFileSync("src/localization/languageRegistry.json", "utf8"));
  for (const language of languages.filter(language => !language.inherits)) {
    const readCatalog = name => JSON.parse(readFileSync(`src/localization/catalogs/${language.id}/${name}.json`, "utf8"));
    const messages = { ...readCatalog("ui"), ...readCatalog("story") };
    for (const key of [...Object.values(storyDefinitions).flatMap(story => [story.title, ...story.panels.map(panel => panel.caption)]),
      "story.skip", "story.previous", "story.next", "story.start", "story.label", "story.read", "story.fixedOrderDate"]) assert(messages[key]?.trim(), `${language.id}: ${key}`);
  }
});
