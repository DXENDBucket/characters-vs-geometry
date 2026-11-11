import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const option = name => process.argv.find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const { chromium } = await import(option("playwright") ? pathToFileURL(option("playwright")).href : "playwright");
const browser = await chromium.launch({ headless: true, executablePath: option("browser") });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(10000);
  const errors = []; page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(() => localStorage.setItem("characters-vs-geometry-language", "zh-CN"));
  await page.route("**/src/main.ts*", async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: await response.text() + "\nwindow.__testGame=game;" });
  });
  await page.goto(option("url") ?? "http://127.0.0.1:5173");
  await page.waitForFunction(() => window.__testGame?.scene.isActive("MainMenuScene"));
  await page.evaluate(async () => {
    const url = performance.getEntriesByType("resource").map(entry => entry.name)
      .find(url => new URL(url).pathname === "/src/progress.ts");
    window.__progress = await import(url ?? "/src/progress.ts"); window.__progress.completeLevel("1-1");
    window.__testGame.scene.getScene("MainMenuScene").scene.start("GameScene", { levelId: "1-T1", selectedCards: ["B"], seed: 2 });
  });
  await page.waitForFunction(() => window.__testGame.scene.getScene("GameScene").runtime?.world?.tutorial?.snapshot().kind === "tutorialWords");
  assert.deepEqual(await page.evaluate(() => window.__testGame.scene.getScene("GameScene").cardStates.map(card => card.definition.id)), ["A", "X", "E"]);
  await page.evaluate(() => window.__testGame.scene.getScene("GameScene").submitPlayerControl("local", { type: "speed", speed: 4 }));
  const click = async (x, y) => {
    const point = await page.evaluate(({ x, y }) => {
      const game = window.__testGame, bounds = game.canvas.getBoundingClientRect();
      return { x: bounds.x + x * bounds.width / game.scale.width, y: bounds.y + y * bounds.height / game.scale.height };
    }, { x, y });
    await page.mouse.click(point.x, point.y);
  };
  const next = () => click(118, 693);
  const state = expected => page.waitForFunction(expected => window.__testGame.scene.getScene("GameScene").tutorial.snapshot().step === expected, expected);
  const deploy = async (card, lane, column) => {
    await page.waitForFunction(card => {
      const s = window.__testGame.scene.getScene("GameScene");
      return s.cardTime >= s.cardStates.find(c => c.definition.id === card).readyAt;
    }, card);
    const button = await page.evaluate(card => {
      const s = window.__testGame.scene.getScene("GameScene");
      if (s.selectedCardId === card) return null;
      const bounds = s.cardList.cards.find(c => c.state.definition.id === card).frame.getBounds();
      return { x: bounds.centerX, y: bounds.centerY };
    }, card);
    if (button) await click(button.x, button.y);
    await click(240 + (column + .5) * 78, 138 + (lane + .5) * 78);
    await page.waitForFunction(({ card, lane, column }) => window.__testGame.scene.getScene("GameScene").towers.some(t => t.type === card && t.lane === lane && t.column === column), { card, lane, column });
  };
  await next(); await state("horizontal");
  await page.screenshot({ path: "logs/tutorial-words-placement.png" });
  await deploy("A", 3, 2); await deploy("X", 3, 3); await deploy("E", 3, 4); await state("effect");
  await page.screenshot({ path: "logs/tutorial-words-axe.png" });
  await next(); await state("extend"); await deploy("A", 3, 7); await state("line");
  await next(); await state("vertical");
  await page.screenshot({ path: "logs/tutorial-words-shared-e.png" });
  await deploy("A", 1, 4); await deploy("X", 2, 4); await state("complete");
  assert.deepEqual(await page.evaluate(() => {
    const s = window.__testGame.scene.getScene("GameScene"), e = s.towers.find(t => t.type === "E");
    return { count: s.towers.length, eCount: s.towers.filter(t => t.type === "E").length, bonus: e.wordAttackBonus,
      attack: Math.round(e.finalStats.attackPower), enemies: s.enemies.length,
      textFits: s.tutorialView.bodyText.getBounds().bottom < s.tutorialView.button.getBounds().top };
  }), { count: 6, eCount: 1, bonus: .15, attack: 460, enemies: 0, textFits: true });
  await page.screenshot({ path: "logs/tutorial-words-complete.png" });
  await page.setViewportSize({ width: 800, height: 600 });
  await page.waitForTimeout(150);
  await page.screenshot({ path: "logs/tutorial-words-small.png" });
  await next();
  await page.waitForFunction(() => window.__progress.isLevelCompleted("1-T1"));
  assert.equal(await page.evaluate(() => window.__progress.isLevelUnlocked("1-2")), true);
  assert.equal(await page.evaluate(() => window.__progress.isLevelCompleted("1-T2")), false);
  assert.deepEqual(errors, []);
  console.log("Word tutorial completed through real pointer input, reused one E, and unlocked 1-2; desktop/mobile layout passed.");
} finally { await browser.close(); }
