import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const option = name => process.argv.find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const { chromium } = await import(option("playwright") ? pathToFileURL(option("playwright")).href : "playwright");
const browser = await chromium.launch({ executablePath: option("browser"), headless: true });
const levelId = option("story") ?? "1-ST1";
const chapterPrefix = levelId.replace(/-ST\d+$/, "");
const chapterId = chapterPrefix === "AE-EX" ? "AE2" : chapterPrefix;
const destination = { levelId, chapterId, difficulty: 3, unlimitedFirepower: false, mapOffset: { x: 0, y: 0 } };
try {
  await mkdir("logs", { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/src/main.ts*", async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: await response.text() + "\nwindow.__testGame=game;" });
  });
  await page.goto(option("url") ?? "http://127.0.0.1:5173");
  await page.waitForFunction(() => window.__testGame?.scene.getScenes(true).length);
  await page.evaluate(async () => {
    const url = performance.getEntriesByType("resource").map(entry => entry.name)
      .find(url => new URL(url).pathname === "/src/progress.ts");
    const progress = await import(url ?? "/src/progress.ts");
    progress.completeAllLevels();
  });
  const start = async (language = "zh-CN") => {
    await page.evaluate(({ destination, language }) => {
      localStorage.setItem("characters-vs-geometry-language", language);
      const game = window.__testGame;
      for (const scene of game.scene.getScenes(true)) game.scene.stop(scene.sys.settings.key);
      game.scene.start("StoryScene", destination);
    }, { destination, language });
    await page.waitForFunction(() => window.__testGame.scene.isActive("StoryScene"));
    await page.waitForTimeout(300);
  };
  const state = () => page.evaluate(() => {
    const scene = window.__testGame.scene.getScene("StoryScene");
    return { current: scene.currentPanel, visible: scene.panels.map(panel => panel.content.visible) };
  });
  const { languages } = JSON.parse(await readFile("src/localization/languageRegistry.json", "utf8"));
  for (const language of languages) {
    await start(language.id);
    assert.deepEqual(await state(), { current: 0, visible: [true, false, false, false] });
    assert.equal(await page.evaluate(() => window.__testGame.scene.getScene("StoryScene").story.id), levelId);
    const date = await page.evaluate(() => {
      const scene = window.__testGame.scene.getScene("StoryScene");
      const label = scene.children.getByName("story-date");
      return label ? { text: label.text, bottom: label.getBounds().bottom, firstPanelY: scene.panels[0].root.y,
        ...scene.story.date } : null;
    });
    if (levelId === "AE-EX-ST1") assert.equal(date, null);
    else {
      assert(date);
      const expectedDate = new Intl.DateTimeFormat(language.locale, {
        year: "numeric", month: "long", timeZone: "UTC", calendar: "gregory"
      }).format(Date.UTC(date.year, date.month - 1));
      assert(date.text.includes(expectedDate), `${language.id}: ${date.text}`);
      assert(date.bottom < date.firstPanelY);
    }
    assert.deepEqual(await page.evaluate(() => window.__testGame.scene.getScene("StoryScene").panels.flatMap(panel => panel.content.list[1].list)
      .filter(object => object.type === "Text").map(object => object.text)), ["Α", "α"]);
    if (levelId === "4-ST1") assert.deepEqual(await page.evaluate(() => window.__testGame.scene.getScene("StoryScene").panels
      .map(panel => panel.content.list[1].list.filter(object => object.name === "story-heart-leader").length)), [0, 1, 1, 1]);
    await page.keyboard.press("ArrowLeft");
    await page.waitForTimeout(80);
    assert.equal((await state()).current, 0);
    for (let i = 1; i < 4; i++) {
      await page.keyboard.press("ArrowRight");
      await page.waitForTimeout(40);
      assert.equal((await state()).current, i, `${language.id}: advance ${i}`);
    }
    await page.waitForTimeout(260);
    const bounds = await page.evaluate(() => {
      const scene = window.__testGame.scene.getScene("StoryScene");
      return scene.panels.map(panel => ({ width: panel.caption.width, height: panel.caption.height,
        maxWidth: panel.frame.width - 44, maxHeight: 96 }));
    });
    for (const b of bounds) assert(b.width <= b.maxWidth + 1 && b.height <= b.maxHeight, `${language.id}: ${JSON.stringify(b)}`);
    if (["zh-CN", "en", "ru"].includes(language.id)) await page.screenshot({ path: `logs/story-${levelId}-${language.id}.png` });
    await page.keyboard.press("ArrowLeft");
    await page.waitForTimeout(40);
    assert.deepEqual(await state(), { current: 2, visible: [true, true, true, false] });
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => window.__testGame.scene.isActive("LevelSelectScene"));
    assert.equal(await page.evaluate(() => window.__testGame.scene.getScene("LevelSelectScene").difficulty), 3);
  }
  await start();
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press("Enter");
    await page.waitForTimeout(80);
  }
  await page.waitForFunction(() => window.__testGame.scene.isActive("LevelSelectScene"));
  await start();
  await page.mouse.click(1116, 62);
  await page.waitForFunction(() => window.__testGame.scene.isActive("LevelSelectScene"));
  await start();
  await page.mouse.click(154, 700);
  await page.waitForFunction(() => window.__testGame.scene.isActive("LevelSelectScene"));
  await page.waitForFunction(() => !document.querySelector(".scene-transition"));
  assert.equal(await page.evaluate(() => window.__testGame.scene.getScene("LevelSelectScene").selectedLevelId), levelId);
  await page.screenshot({ path: `logs/story-${levelId}-level-node.png` });
  await page.evaluate(() => window.__testGame.scene.getScene("LevelSelectScene").startSelectedLevel());
  await page.waitForFunction(() => window.__testGame.scene.isActive("StoryScene"));
  await page.waitForFunction(() => !document.querySelector(".scene-transition"));
  await page.mouse.click(1064, 700);
  await page.waitForTimeout(80);
  assert.equal((await state()).current, 1);
  await page.mouse.click(792, 700);
  await page.waitForTimeout(80);
  assert.equal((await state()).current, 0);
  await page.setViewportSize({ width: 800, height: 600 });
  await page.waitForTimeout(200);
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(80);
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(80);
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(260);
  await page.screenshot({ path: `logs/story-${levelId}-small.png` });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => window.__testGame.scene.isActive("LevelSelectScene"));
  await page.waitForFunction(() => !document.querySelector(".scene-transition"));
  await page.evaluate(chapterPrefix => {
    const scene = window.__testGame.scene.getScene("LevelSelectScene");
    scene.selectedLevelId = `${chapterPrefix}-1`;
    scene.startSelectedLevel();
  }, chapterPrefix);
  await page.waitForFunction(() => window.__testGame.scene.isActive("CardSelectScene"));
  assert.equal(await page.evaluate(() => window.__testGame.scene.isActive("StoryScene")), false);
  assert.deepEqual(errors, []);
  console.log("Story: all 11 languages, navigation, skip, level entry, small viewport and reduced motion passed.");
} finally {
  await browser.close();
}
