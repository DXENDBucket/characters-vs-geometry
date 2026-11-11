import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const option = name => process.argv.find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const { chromium } = await import(option("playwright") ? pathToFileURL(option("playwright")).href : "playwright");
const browser = await chromium.launch({ headless: true, executablePath: option("browser") });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = []; page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(() => localStorage.setItem("characters-vs-geometry-language", "zh-CN"));
  await page.route("**/src/main.ts*", async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: await response.text() + "\nwindow.__testGame=game;" });
  });
  await page.goto(option("url") ?? "http://127.0.0.1:5173");
  const settled = async key => {
    await page.waitForFunction(key => window.__testGame?.scene.isActive(key), key);
    await page.locator(".scene-transition").waitFor({ state: "detached" });
  };
  await settled("MainMenuScene");
  await page.evaluate(async () => (await import("/src/progress.ts")).completeAllLevels());
  assert.equal(await page.evaluate(() => {
    const s = window.__testGame.scene.getScene("MainMenuScene");
    s.items[0].action(); s.items[3].action();
    return document.querySelectorAll(".scene-transition").length;
  }), 1, "Repeated navigation must share one transition and keep the first destination");
  await settled("ChapterGroupSelectScene");
  assert.equal(await page.evaluate(() => window.__testGame.scene.isActive("SettingsScene")), false);
  await page.screenshot({ path: "logs/navigation-groups.png" });
  await page.evaluate(() => window.__testGame.scene.getScene("ChapterGroupSelectScene").openGroup(0));
  await settled("ChapterSelectScene");
  await page.evaluate(() => {
    const s = window.__testGame.scene.getScene("ChapterSelectScene");
    s.openChapter(s.chapters.find(c => c.id === "1"), { x: s.mapViewport.centerX, y: s.mapViewport.centerY });
  });
  await settled("LevelSelectScene");
  const selection = await page.evaluate(() => {
    const s = window.__testGame.scene.getScene("LevelSelectScene"); s.selectedLevelId = "1-3";
    s.setMapOffset(-200, s.mapContainer.y);
    const selection = { x: s.mapContainer.x, y: s.mapContainer.y };
    s.startSelectedLevel(); return selection;
  });
  await settled("CardSelectScene");
  await page.evaluate(() => window.__testGame.scene.getScene("CardSelectScene").backToLevelSelect());
  await settled("LevelSelectScene");
  assert.deepEqual(await page.evaluate(() => {
    const s = window.__testGame.scene.getScene("LevelSelectScene");
    return { id: s.selectedLevelId, x: s.mapContainer.x, y: s.mapContainer.y };
  }), { id: "1-3", ...selection });
  await page.evaluate(() => window.__testGame.scene.getScene("LevelSelectScene").startSelectedLevel());
  await settled("CardSelectScene");
  await page.evaluate(() => {
    const s = window.__testGame.scene.getScene("CardSelectScene"); s.clearLoadout(); s.toggleCard("A"); s.startLevel();
  });
  await settled("GameScene");
  await page.evaluate(() => window.__testGame.scene.getScene("GameScene").pauseMenu.actions.restart());
  await page.locator(".scene-transition").waitFor();
  await settled("GameScene");
  await page.evaluate(() => window.__testGame.scene.getScene("GameScene").handleOverlayAction());
  await settled("LevelSelectScene");
  await page.evaluate(() => window.__testGame.scene.getScene("LevelSelectScene").openSettings());
  await settled("SettingsScene");
  await page.evaluate(() => window.__testGame.scene.getScene("SettingsScene").goBack());
  await settled("LevelSelectScene");
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(await page.evaluate(() => {
    const s = window.__testGame.scene.getScene("LevelSelectScene"); s.openSettings();
    return document.querySelectorAll(".scene-transition").length;
  }), 0);
  await settled("SettingsScene");
  assert.deepEqual(errors, []);
  console.log("Page transitions, duplicate input, selection restoration, restart and reduced motion passed.");
} finally { await browser.close(); }
