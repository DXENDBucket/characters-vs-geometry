import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const option = name => process.argv.find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const { chromium } = await import(option("playwright") ? pathToFileURL(option("playwright")).href : "playwright");
const browser = await chromium.launch({ headless: true, executablePath: option("browser") });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(15000);
  const errors = []; page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(() => localStorage.setItem("characters-vs-geometry-language", "zh-CN"));
  await page.route("**/src/main.ts*", async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: await response.text() + "\nwindow.__testGame=game;" });
  });
  await page.goto(option("url") ?? "http://127.0.0.1:5173");
  await page.waitForFunction(() => window.__testGame?.scene.isActive("MainMenuScene"));
  const initial = await page.evaluate(async () => {
    const mod = path => import(performance.getEntriesByType("resource").map(e => e.name).find(url => url.split("?")[0].endsWith(path)) ?? path);
    window.__progress = await mod("/src/progress.ts");
    window.__notice = await mod("/src/encyclopediaNotifications.ts");
    window.__cards = (await mod("/src/registry/cardDefinitions.ts")).allCardDefinitions;
    window.__words = (await mod("/src/data/words.ts")).wordDefinitions;
    window.__readAll = () => {
      for (const card of window.__cards) window.__notice.readEncyclopediaEntry({ card });
      for (const word of window.__words) window.__notice.readEncyclopediaEntry(word);
    };
    const s = window.__testGame.scene.getScene("MainMenuScene");
    return s.root.list.find(obj => obj.name === "encyclopedia-unread").visible;
  });
  assert.equal(initial, true);
  await page.screenshot({ path: "logs/encyclopedia-unread-menu.png" });
  const updates = await page.evaluate(() => {
    const badge = window.__testGame.scene.getScene("MainMenuScene").root.list.find(obj => obj.name === "encyclopedia-unread");
    window.__readAll(); const cleared = !badge.visible;
    window.__progress.completeLevel("1-1");
    return { cleared, unlocked: badge.visible, word: window.__notice.isEncyclopediaEntryUnread("word:AXE") };
  });
  assert.deepEqual(updates, { cleared: true, unlocked: true, word: true });
  await page.evaluate(() => window.__testGame.scene.getScene("MainMenuScene").scene.start("LevelSelectScene", { chapterId: "1" }));
  await page.waitForFunction(() => window.__testGame.scene.getScene("LevelSelectScene").encyclopediaPanel);
  const deepLink = await page.evaluate(() => {
    const s = window.__testGame.scene.getScene("LevelSelectScene"), p = s.encyclopediaPanel;
    window.__progress.resetProgress(); window.__progress.completeLevel("1-1");
    p.openTower("E");
    return { selected: p.selectedEntryId, aUnread: window.__notice.isEncyclopediaEntryUnread("tower:A"),
      eUnread: window.__notice.isEncyclopediaEntryUnread("tower:E"),
      towers: p.tabs.find(t => t.tab === "towers").badge.visible,
      words: p.tabs.find(t => t.tab === "words").badge.visible,
      cases: p.cardCaseButtons.map(b => b.badge.visible) };
  });
  assert.deepEqual(deepLink, { selected: "tower:E", aUnread: true, eUnread: false,
    towers: true, words: true, cases: [true, true, false] });
  await page.screenshot({ path: "logs/encyclopedia-unread-towers.png" });
  await page.evaluate(() => {
    window.__progress.unlockAllCards();
    window.__testGame.scene.getScene("LevelSelectScene").encyclopediaPanel.setCardCase("ascii");
  });
  await page.setViewportSize({ width: 800, height: 600 });
  await page.screenshot({ path: "logs/encyclopedia-unread-ascii-small.png" });
  const wordState = await page.evaluate(() => {
    const p = window.__testGame.scene.getScene("LevelSelectScene").encyclopediaPanel;
    p.open("words");
    return { selected: p.selectedEntryId, casesHidden: p.cardCaseButtons.every(b => !b.badge.visible),
      axeUnread: window.__notice.isEncyclopediaEntryUnread("word:AXE"),
      careUnread: window.__notice.isEncyclopediaEntryUnread("word:CARE") };
  });
  assert.deepEqual(wordState, { selected: "word:AXE", casesHidden: true, axeUnread: false, careUnread: true });
  await page.screenshot({ path: "logs/encyclopedia-unread-words-small.png" });
  const cleared = await page.evaluate(() => {
    const s = window.__testGame.scene.getScene("LevelSelectScene"), p = s.encyclopediaPanel;
    window.__readAll();
    const tabsHidden = p.tabs.every(b => !b.badge.visible);
    p.close();
    return { tabsHidden, entranceHidden: !s.children.list.find(obj => obj.name === "encyclopedia-unread" && obj.getData("scope") === "global").visible };
  });
  assert.deepEqual(cleared, { tabsHidden: true, entranceHidden: true });
  await page.reload();
  await page.waitForFunction(() => window.__testGame?.scene.isActive("MainMenuScene"));
  assert.equal(await page.evaluate(() => window.__testGame.scene.getScene("MainMenuScene").root.list.find(obj => obj.name === "encyclopedia-unread").visible), false);
  assert.deepEqual(errors, []);
  console.log("Unread entry, category and menu badges, direct links, unlocks and persistence passed at desktop/small viewports.");
} finally { await browser.close(); }
