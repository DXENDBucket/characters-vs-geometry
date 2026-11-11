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
  await page.evaluate(async () => {
    const url = performance.getEntriesByType("resource").map(entry => entry.name).find(url => /\/src\/progress\.ts(?:\?|$)/.test(url));
    (await import(url ?? "/src/progress.ts")).completeLevel("1-1");
    window.__testGame.scene.getScene("MainMenuScene").scene.start("EncyclopediaScene");
  });
  await page.waitForFunction(() => window.__testGame.scene.getScene("EncyclopediaScene").panel);
  await page.evaluate(() => window.__testGame.scene.getScene("EncyclopediaScene").panel.open("words"));
  assert.deepEqual(await page.evaluate(() => window.__testGame.scene.getScene("EncyclopediaScene").panel.currentEntries().map(entry => entry.word)), ["AXE"]);
  await page.screenshot({ path: "logs/words-encyclopedia.png" });
  await page.setViewportSize({ width: 800, height: 600 });
  await page.screenshot({ path: "logs/words-encyclopedia-small.png" });
  await page.evaluate(async () => {
    const url = performance.getEntriesByType("resource").map(entry => entry.name).find(url => /\/src\/progress\.ts(?:\?|$)/.test(url));
    (await import(url ?? "/src/progress.ts")).unlockAllCards();
    const panel = window.__testGame.scene.getScene("EncyclopediaScene").panel;
    panel.open("words"); panel.selectEntry(panel.currentEntries().find(entry => entry.word === "Charset"));
  });
  await page.screenshot({ path: "logs/words-charset-encyclopedia-small.png" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(150);
  await page.screenshot({ path: "logs/words-charset-encyclopedia.png" });
  for (const [word, expected] of Object.entries({ CARE: "50%", CAST: "30%", CHAIN: "75%", ICE: "0.25", LINK: "不能再次转移", RISK: "50%", WALL: "25%", Words: "0.7%" })) {
    const description = await page.evaluate(word => {
      const panel = window.__testGame.scene.getScene("EncyclopediaScene").panel;
      const entry = panel.currentEntries().find(entry => entry.word === word);
      panel.selectEntry(entry);
      return entry.description;
    }, word);
    assert.ok(description.includes(expected));
    await page.screenshot({ path: `logs/words-${word.toLowerCase()}-encyclopedia.png` });
  }
  await page.evaluate(() => window.__testGame.scene.getScene("EncyclopediaScene").scene.start("GameScene", {
    levelId: "1-9", selectedCards: ["A", "X", "E", "B", "#"], difficulty: 3, persistProgress: false
  }));
  await page.waitForFunction(() => window.__testGame.scene.getScene("GameScene").runtime?.deployment);
  const result = await page.evaluate(() => {
    const s = window.__testGame.scene.getScene("GameScene"), deploy = s.runtime.deployment;
    const a = deploy.spawnGeneratedTower("A", 3, 3, 1);
    deploy.spawnGeneratedTower("X", 3, 4, 1);
    deploy.spawnGeneratedTower("E", 3, 5, 1);
    deploy.spawnGeneratedTower("B", 3, 8, 1);
    s.syncBattleOverlays(); s.shifter.setActive(true); s.shifter.selectTower(a, false);
    return { bonus: a.wordAttackBonus, attack: a.finalStats.attackPower, base: a.baseStats.attackPower,
      frames: s.battlefield.worldLayer.list.filter(obj => obj.name === "word-frame").length,
      waves: s.battlefield.worldLayer.list.filter(obj => obj.name === "word-activation-wave").length };
  });
  assert.equal(result.bonus, .15); assert.equal(result.attack, result.base * 1.15);
  assert.equal(result.frames, 1); assert.equal(result.waves, 1);
  await page.waitForTimeout(220);
  await page.screenshot({ path: "logs/words-activation.png" });
  const firstFrame = await page.evaluate(() => [...window.__testGame.scene.getScene("GameScene").battlefield.worldLayer.list.find(obj => obj.name === "word-frame").commandBuffer]);
  await page.waitForTimeout(800);
  assert.notDeepEqual(await page.evaluate(() => [...window.__testGame.scene.getScene("GameScene").battlefield.worldLayer.list.find(obj => obj.name === "word-frame").commandBuffer]), firstFrame);
  await page.waitForFunction(() => !window.__testGame.scene.getScene("GameScene").battlefield.worldLayer.list.some(obj => obj.name === "word-activation-wave"));
  await page.screenshot({ path: "logs/words-battle.png" });
  await page.setViewportSize({ width: 800, height: 600 });
  await page.screenshot({ path: "logs/words-battle-small.png" });
  await page.evaluate(() => {
    const s = window.__testGame.scene.getScene("GameScene");
    s.runtime.removeTower(s.towers.find(t => t.type === "X")); s.runtime.board.refresh(); s.syncBattleOverlays();
  });
  assert.equal(await page.evaluate(() => window.__testGame.scene.getScene("GameScene").battlefield.worldLayer.list.filter(obj => obj.name === "word-frame").length), 0);
  await page.setViewportSize({ width: 1440, height: 900 });
  const linked = await page.evaluate(async () => {
    const s = window.__testGame.scene.getScene("GameScene"), deploy = s.runtime.deployment;
    const x = deploy.spawnGeneratedTower("X", 1, 9, 1), link = deploy.spawnGeneratedTower("&", 3, 4, 1);
    const { connectTowerTopology } = await import("/src/game/towerTopology.ts");
    connectTowerTopology(link, { lane: 1, column: 9 }, s.towers, s.battleTime);
    s.runtime.board.refresh(); s.syncBattleOverlays();
    return { bonus: x.wordAttackBonus, lineBonus: s.towers.find(t => t.type === "B").wordAttackBonus,
      frames: s.battlefield.worldLayer.list.filter(obj => obj.name === "word-frame").length };
  });
  assert.deepEqual(linked, { bonus: .15, lineBonus: .15, frames: 1 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: "logs/words-topology.png" });
  await page.evaluate(async () => {
    const s = window.__testGame.scene.getScene("GameScene");
    s.runtime.removeTower(s.towers.find(t => t.type === "E"));
    s.runtime.deployment.spawnGeneratedTower("E", 1, 10, 1);
    const link = s.runtime.deployment.spawnGeneratedTower("&", 3, 5, 1);
    const { connectTowerTopology } = await import("/src/game/towerTopology.ts");
    connectTowerTopology(link, { lane: 1, column: 10 }, s.towers, s.battleTime);
    s.runtime.board.refresh(); s.syncBattleOverlays();
  });
  await page.waitForTimeout(800);
  await page.screenshot({ path: "logs/words-topology-islands.png" });
  const charset = await page.evaluate(() => {
    const s = window.__testGame.scene.getScene("GameScene");
    for (const lane of [6, 5]) {
      for (const [col, id] of [..."CHARSET"].entries()) s.runtime.deployment.spawnGeneratedTower(id, lane, col, 1);
      s.runtime.board.refresh();
    }
    s.syncBattleOverlays();
    return { queue: s.runtime.world.wordActivationOrder.length,
      frames: s.battlefield.worldLayer.list.filter(obj => obj.name === "word-frame").length };
  });
  assert.deepEqual(charset, { queue: 2, frames: 3 });
  await page.waitForTimeout(220);
  const flash = () => page.evaluate(() => {
    const s = window.__testGame.scene.getScene("GameScene");
    return { board: s.battlefield.worldLayer.list.filter(obj => obj.name === "word-activation-wave").length,
      cards: s.cardList.wordFlash.commandBuffer.length,
      clipped: s.cardList.wordFlash.parentContainer.mask !== null };
  });
  assert.equal((await flash()).board, 0);
  assert.ok((await flash()).cards > 0);
  assert.equal((await flash()).clipped, true);
  await page.screenshot({ path: "logs/words-charset-card-flash.png" });
  await page.waitForTimeout(800);
  assert.equal((await flash()).cards, 0);
  await page.screenshot({ path: "logs/words-charset-standby.png" });
  await page.evaluate(() => {
    const s = window.__testGame.scene.getScene("GameScene");
    s.runtime.removeTower(s.towers.find(t => t.type === "C" && t.lane === 6));
    s.runtime.board.refresh(); s.syncBattleOverlays();
  });
  await page.waitForTimeout(220);
  assert.equal((await flash()).board, 0);
  assert.ok((await flash()).cards > 0);
  const burning = await page.evaluate(() => {
    const s = window.__testGame.scene.getScene("GameScene");
    for (const [column, id] of [..."FIRE"].entries()) s.runtime.deployment.spawnGeneratedTower(id, 2, column, 1);
    s.runtime.board.refresh();
    s.runtime.spawnEnemy({ kind: "trapezoid", lane: 2, x: 900, waveNumber: 1, waveWeight: 70, time: s.battleTime, finalDamageReduction: 0 });
    const enemy = s.enemies.at(-1), source = s.towers.find(t => t.type === "I" && t.lane === 2);
    s.runtime.combat.damageEnemy(enemy, 1000, "true", source); s.syncBattleOverlays();
    const graphic = s.battlefield.worldLayer.list.find(obj => obj.name === "burning-particles");
    s.syncBattleOverlays();
    const oneLayer = graphic.commandBuffer.length;
    s.runtime.combat.damageEnemy(enemy, 100, "true", source); s.syncBattleOverlays();
    return { oneLayer, twoLayers: graphic.commandBuffer.length, inFront: graphic.depth > enemy.body.depth,
      burns: enemy.statusEffects.filter(effect => effect.name === "burning").length };
  });
  assert.ok(burning.oneLayer > 0);
  assert.equal(burning.oneLayer, burning.twoLayers);
  assert.equal(burning.burns, 2);
  assert.equal(burning.inFront, true);
  await page.screenshot({ path: "logs/words-fire-burning.png" });
  await page.setViewportSize({ width: 800, height: 600 });
  await page.waitForTimeout(150);
  await page.screenshot({ path: "logs/words-fire-burning-small.png" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(150);
  const spread = await page.evaluate(() => {
    const s = window.__testGame.scene.getScene("GameScene"), target = s.enemies.find(e => e.kind === "trapezoid");
    s.runtime.combat.damageEnemy(target, 1e8, "true"); s.syncBattleOverlays();
    return { circles: s.battlefield.worldLayer.list.filter(obj => obj.name === "burning-spread").length,
      friendlyBurns: s.towers.filter(t => t.statusEffects.some(effect => effect.name === "burning")).length };
  });
  assert.equal(spread.circles, 1);
  assert.ok(spread.friendlyBurns > 0);
  await page.waitForTimeout(100);
  await page.screenshot({ path: "logs/words-fire-spread.png" });
  await page.waitForTimeout(550);
  assert.equal(await page.evaluate(() => window.__testGame.scene.getScene("GameScene").battlefield.worldLayer.list.filter(obj => obj.name === "burning-spread").length), 0);
  const chain = await page.evaluate(() => {
    const s = window.__testGame.scene.getScene("GameScene");
    for (const [column, id] of [..."CHAIN"].entries()) s.runtime.deployment.spawnGeneratedTower(id, 0, column, 1);
    s.runtime.board.refresh();
    for (const x of [700, 850]) s.runtime.spawnEnemy({ kind: "trapezoid", lane: 0, x,
      waveNumber: 1, waveWeight: 70, time: s.battleTime, finalDamageReduction: 0 });
    const [first, next] = s.enemies.slice(-2), source = s.towers.find(t => t.type === "A" && t.lane === 0);
    const before = next.hp;
    s.runtime.combat.damageEnemy(first, 1000, "true", source, { singleTarget: true });
    s.syncBattleOverlays();
    const graphic = s.battlefield.worldLayer.list.find(obj => obj.name === "word-chain-hit");
    window.__chainGraphic = graphic;
    return { ratio: source.wordChainOnHit, loss: before - next.hp, commands: graphic?.commandBuffer.length };
  });
  assert.equal(chain.ratio, .75); assert.equal(chain.loss, 750); assert.ok(chain.commands > 0);
  await page.screenshot({ path: "logs/words-chain-hit.png" });
  await page.waitForTimeout(250);
  await page.waitForFunction(() => !window.__testGame.scene.getScene("GameScene").battlefield.worldLayer.list.includes(window.__chainGraphic));
  const words = await page.evaluate(() => {
    const s = window.__testGame.scene.getScene("GameScene"), target = s.towers.find(t => t.type === "B");
    const oldMax = target.maxHp, oldRatio = target.hp / target.maxHp;
    for (const [column, id] of [..."WORDS"].entries()) s.runtime.deployment.spawnGeneratedTower(id, 4, column, 1);
    s.runtime.board.refresh(); s.syncBattleOverlays();
    return { bonus: target.wordMaxHpBonus, oldMax, max: target.maxHp, oldRatio, ratio: target.hp / target.maxHp };
  });
  assert.ok(words.bonus > 0 && words.bonus <= .5);
  assert.ok(Math.abs(words.max - words.oldMax * (1 + words.bonus)) < 1e-8);
  assert.ok(Math.abs(words.ratio - words.oldRatio) < 1e-10);
  await page.screenshot({ path: "logs/words-global-bonus.png" });
  assert.deepEqual(errors, []);
  console.log("Word encyclopedia, shared animated frame, activation wave, removal and remote & connection passed at desktop/mobile sizes.");
} finally { await browser.close(); }
