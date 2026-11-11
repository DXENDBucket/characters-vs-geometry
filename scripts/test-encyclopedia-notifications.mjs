import assert from "node:assert/strict";
import { test } from "node:test";
import { EventEmitter } from "node:events";
import { createTypeScriptLoader } from "./helpers/load-typescript.mjs";

const KEY = "characters-vs-geometry-progress-v1";
function fixture(entries = {}) {
  const values = new Map(Object.entries(entries));
  const storage = { get length() { return values.size; }, key: i => [...values.keys()][i] ?? null,
    getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
  const load = createTypeScriptLoader({}, { window: { localStorage: storage } });
  return { storage, load, progress: load("src/progress.ts"), notice: load("src/encyclopediaNotifications.ts") };
}

function readAvailable(f) {
  for (const card of f.load("src/registry/cardDefinitions.ts").allCardDefinitions) f.notice.readEncyclopediaEntry({ card });
  for (const word of f.load("src/data/words.ts").wordDefinitions) f.notice.readEncyclopediaEntry(word);
}

test("only unlocked towers and discovered words notify, with independent per-entry reads", () => {
  const f = fixture(), n = f.notice;
  assert.equal(n.hasUnreadEncyclopedia(), true);
  assert.equal(n.hasUnreadEncyclopedia("towers", "uppercase"), true);
  assert.equal(n.hasUnreadEncyclopedia("towers", "lowercase"), false);
  assert.equal(n.hasUnreadEncyclopedia("towers", "ascii"), false);
  assert.equal(n.hasUnreadEncyclopedia("words"), false);
  assert.equal(n.hasUnreadEncyclopedia("enemies"), false);
  n.readEncyclopediaEntry({ card: { id: "A" } });
  assert.equal(n.isEncyclopediaEntryUnread("tower:A"), false);
  assert.equal(n.isEncyclopediaEntryUnread("tower:B"), true);
  n.readEncyclopediaEntry({ card: { id: "E" } });
  assert.equal(f.progress.hasReadEncyclopediaEntry("tower:E"), false, "Locked previews cannot pre-clear unlocks");
  readAvailable(f);
  assert.equal(n.hasUnreadEncyclopedia(), false);
});

test("unlocking a letter reveals its tower and completed words; repeat clears do not re-notify", () => {
  const f = fixture(), n = f.notice;
  readAvailable(f); f.progress.completeLevel("1-1");
  assert.equal(n.isEncyclopediaEntryUnread("tower:E"), true);
  assert.equal(n.isEncyclopediaEntryUnread("word:AXE"), true);
  n.readEncyclopediaEntry({ card: { id: "E" } });
  assert.equal(n.hasUnreadEncyclopedia("words"), true);
  n.readEncyclopediaEntry({ word: "AXE" }); readAvailable(f);
  f.progress.completeLevel("1-1");
  assert.equal(n.hasUnreadEncyclopedia(), false);
  f.progress.unlockAllCards();
  assert.equal(n.isEncyclopediaEntryUnread("word:AXE"), false, "Unlocking alternate letter cases does not reset word reads");
  assert.equal(n.hasUnreadEncyclopedia("towers", "lowercase"), true);
  assert.equal(n.hasUnreadEncyclopedia("towers", "ascii"), true);
  assert.equal(n.isEncyclopediaEntryUnread("word:Words"), true);
  readAvailable(f); assert.equal(n.hasUnreadEncyclopedia(), false);
});

test("read states persist through reload and export/import, while reset clears them", () => {
  const f = fixture(); f.progress.completeAllLevels(); readAvailable(f);
  f.progress.reloadProgress(); assert.equal(f.notice.hasUnreadEncyclopedia(), false);
  const archive = f.load("src/saveArchive.ts");
  const saved = archive.exportSaveArchive(f.storage);
  f.progress.resetProgress();
  assert.equal(f.notice.isEncyclopediaEntryUnread("tower:A"), true);
  archive.importSaveArchive(saved, f.storage); f.progress.reloadProgress();
  assert.equal(f.notice.hasUnreadEncyclopedia(), false);
  const restored = fixture({ [KEY]: f.storage.getItem(KEY) });
  assert.equal(restored.notice.hasUnreadEncyclopedia(), false);
});

test("older profiles keep their progress and treat unrecorded unlocked entries as unread", () => {
  const f = fixture({ [KEY]: JSON.stringify({ version: 1, tutorialOrderVersion: 3,
    completedLevelIds: ["1-1"], allCardsUnlocked: false }) });
  assert.equal(f.progress.isLevelCompleted("1-1"), true);
  assert.equal(f.notice.isEncyclopediaEntryUnread("word:AXE"), true);
  const revision = f.progress.getProgressRevision();
  f.notice.readEncyclopediaEntry({ word: "AXE" });
  assert.equal(f.progress.getProgressRevision(), revision + 1);
  f.notice.readEncyclopediaEntry({ word: "AXE" });
  assert.equal(f.progress.getProgressRevision(), revision + 1, "No repeated storage writes on redraw");
});

test("save archives validate read records and preserve independent case-sensitive identities", () => {
  const f = fixture(), archive = f.load("src/saveArchive.ts");
  const envelope = reads => JSON.stringify({ format: "charset-save", version: 1, exportedAt: "2026-11-11T00:00:00Z",
    entries: { [KEY]: JSON.stringify({ version: 1, completedLevelIds: [], allCardsUnlocked: true, readEncyclopediaIds: reads }) } });
  for (const reads of [null, {}, [1], ["tower:"], ["word:" + "x".repeat(65)], ["bad"]]) {
    assert.throws(() => archive.parseSaveArchive(envelope(reads)));
  }
  archive.importSaveArchive(envelope(["tower:A", "word:Words"]), f.storage); f.progress.reloadProgress();
  assert.equal(f.notice.isEncyclopediaEntryUnread("tower:A"), false);
  assert.equal(f.notice.isEncyclopediaEntryUnread("tower:a"), true);
  assert.equal(f.notice.isEncyclopediaEntryUnread("word:Words"), false);
});

test("badges refresh on progress changes and unsubscribe when destroyed", () => {
  const f = fixture();
  class Badge extends EventEmitter {
    setOrigin() { return this; } setName() { return this; }
    setVisible(value) { this.visible = value; return this; }
  }
  const scene = { add: { text: () => new Badge() } };
  let checks = 0;
  const badge = f.load("src/render/unreadBadge.ts").createUnreadBadge(scene, 0, 0,
    () => { checks++; return f.notice.hasUnreadEncyclopedia(); });
  assert.equal(badge.visible, true);
  readAvailable(f); assert.equal(badge.visible, false);
  f.progress.completeLevel("1-1"); assert.equal(badge.visible, true);
  badge.emit("destroy"); const before = checks;
  f.progress.unlockAllCards(); assert.equal(checks, before);
});
