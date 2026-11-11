import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const option = name => process.argv.find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const { chromium } = await import(option("playwright") ? pathToFileURL(option("playwright")).href : "playwright");
const browser = await chromium.launch({ headless: true, executablePath: option("browser") });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = []; page.on("pageerror", error => errors.push(error.message));
  await page.route("**/src/main.ts*", async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: await response.text() + "\nwindow.__testGame=game;" });
  });
  await page.goto(option("url") ?? "http://127.0.0.1:5173");
  await page.waitForFunction(() => window.__testGame?.scene.isActive("MainMenuScene"));
  await page.evaluate(() => window.__testGame.scene.getScene("MainMenuScene").scene.start("GameScene", {
    levelId: "1-9", selectedCards: ["~", "w", "A"], difficulty: 3, persistProgress: false
  }));
  await page.waitForFunction(() => window.__testGame.scene.getScene("GameScene").runtime?.deployment);
  await page.evaluate(async () => {
    const s = window.__testGame.scene.getScene("GameScene"), r = s.runtime;
    window.__ringTower = r.deployment.spawnGeneratedTower("~", 3, 5, 1);
    window.__wingTower = r.deployment.spawnGeneratedTower("w", 5, 9, 1);
    window.__ringTower.skills.fireRing = { sp: 35, spBuffer: 0, activeUntil: 0 };
    window.__wingTower.skills.airPatrol.sp = 20;
    window.__amplifier = r.deployment.spawnGeneratedTower("^", 3, 5, 1);
    r.deployment.spawnGeneratedTower("[]", 3, 5, 1);
    const { syncTowerAttachmentVisual } = await import("/src/render/towerAttachments.ts");
    window.__ringTower.continuousAttack = true;
    syncTowerAttachmentVisual(s, window.__ringTower);
    // Show both badges without allowing ! to auto-cast before the readiness screenshot.
    window.__ringTower.continuousAttack = false;
  });
  await page.waitForFunction(() => window.__testGame.scene.getScene("GameScene").children.list.some(o => o.name === "skill-charges" && o.text === "7/7") ||
    window.__testGame.scene.getScene("GameScene").battlefield.worldLayer.list.some(o => o.name === "skill-charges" && o.text === "7/7"));
  await page.screenshot({ path: "logs/fire-ring-ready.png" });
  const overlay = await page.evaluate(async () => {
    const s = window.__testGame.scene.getScene("GameScene"), t = window.__ringTower;
    const { boardPointerTarget } = await import("/src/game/boardPointerTarget.ts");
    const label = [...s.children.list, ...s.battlefield.worldLayer.list].find(o => o.name === "skill-charges" && o.text === "7/7");
    const marker = t.body.getByName("continuous-attack");
    const a = label.getBounds(), b = marker.getBounds();
    return { separated: a.bottom <= b.top || b.bottom <= a.top || a.right <= b.left || b.right <= a.left,
      selected: boardPointerTarget(s.occupied, [], t.x, t.y - 25).tower.type,
      central: boardPointerTarget(s.occupied, [], t.x, t.y).tower.type,
      caretVisible: window.__amplifier.label.visible,
      caretX: window.__amplifier.label.x, levelX: window.__amplifier.levelText.x, levelY: window.__amplifier.levelText.y };
  });
  assert.deepEqual(overlay, { separated: true, selected: "^", central: "~", caretVisible: true, caretX: 12, levelX: 24, levelY: -17 });
  const started = await page.evaluate(() => {
    const r = window.__testGame.scene.getScene("GameScene").runtime;
    return [r.skills.activateManualSkills([window.__ringTower], "~", null),
      r.skills.activateManualSkills([window.__wingTower], "w", null), window.__wingTower.skills.airPatrol.sp];
  });
  assert.deepEqual(started, ["handled", "handled", 10]);
  await page.waitForTimeout(3300);
  const first = await page.evaluate(() => {
    const s = window.__testGame.scene.getScene("GameScene"), tower = window.__ringTower;
    const graphics = [...s.children.list, ...s.battlefield.worldLayer.list].filter(o => o.name === "fire-ring");
    const labels = [...s.children.list, ...s.battlefield.worldLayer.list].filter(o => o.name === "skill-charges");
    const canvas = tower.label.canvas, pixels = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
    let top = canvas.height, bottom = 0;
    for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) if (pixels[(y * canvas.width + x) * 4 + 3] > 128) {
      top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
    return { count: tower.fireRing.count, commands: graphics.find(g => g.commandBuffer.length)?.commandBuffer.slice(),
      charges: labels.map(l => l.text), glyphCenter: tower.label.y + ((top + bottom) / 2 / canvas.height - .5) * tower.label.height };
  });
  assert.equal(first.count, 7); assert.ok(first.commands.length > 100);
  assert.ok(first.charges.includes("1/2")); assert.ok(first.glyphCenter >= 3 && first.glyphCenter <= 8, `Glyph center: ${first.glyphCenter}`);
  await page.screenshot({ path: "logs/fire-ring-battle.png" });
  await page.waitForTimeout(150);
  const second = await page.evaluate(() => {
    const s = window.__testGame.scene.getScene("GameScene");
    return [...s.children.list, ...s.battlefield.worldLayer.list].find(o => o.name === "fire-ring" && o.commandBuffer.length)?.commandBuffer.slice();
  });
  assert.notDeepEqual(first.commands, second);
  await page.setViewportSize({ width: 800, height: 600 });
  await page.screenshot({ path: "logs/fire-ring-battle-small.png" });
  await page.waitForFunction(() => !window.__ringTower.fireRing, { timeout: 12000 });
  assert.deepEqual(errors, []);
  console.log("Fire ring animation, equal-count release, w charge display and desktop/mobile render passed.");
} finally { await browser.close(); }
