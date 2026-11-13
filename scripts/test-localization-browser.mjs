import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
const option = name => process.argv.find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const { languages } = JSON.parse(await readFile("src/localization/languageRegistry.json", "utf8"));
const catalog = {};
for (const { id } of languages) catalog[id] = JSON.parse(await readFile(`src/localization/catalogs/${id === "zh-TW" ? "zh-CN" : id}/ui.json`, "utf8"));
const { chromium } = await import(option("playwright") ? pathToFileURL(option("playwright")).href : "playwright");
const browser = await chromium.launch({ executablePath: option("browser"), headless: true });
try {
  await mkdir("logs", { recursive: true });
  for (const language of languages.map(language => language.id).filter(id => !option("language") || option("language") === id)) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
    const errors = []; page.on("pageerror", error => errors.push(error.message));
    await page.addInitScript(language => {
      if (!localStorage.getItem("characters-vs-geometry-language")) localStorage.setItem("characters-vs-geometry-language", language);
    }, language);
    await page.route("**/src/main.ts*", async route => {
      const response = await route.fetch();
      await route.fulfill({ response, body: await response.text() + "\nwindow.__testGame=game;" });
    });
    await page.goto(option("url") ?? "http://127.0.0.1:5173");
    await page.waitForFunction(() => window.__testGame?.scene.getScenes(true).length);
    const start = async (key, data = {}) => {
      await page.evaluate(({ key, data }) => {
        const game = window.__testGame;
        for (const scene of game.scene.getScenes(true)) game.scene.stop(scene.sys.settings.key);
        game.scene.start(key, data);
      }, { key, data });
      await page.waitForTimeout(300);
    };
    await start("SettingsScene");
    assert.deepEqual(await page.locator("#charset-language option").allTextContents(), languages.map(language => language.label));
    for (const choice of [...languages.map(language => language.id), language]) {
      await page.locator("#charset-language").selectOption(choice);
      await page.waitForTimeout(100);
      assert.equal(await page.locator("#charset-language").count(), 1);
      assert.equal(await page.locator("#charset-language").inputValue(), choice);
      assert.equal(await page.evaluate(() => localStorage.getItem("characters-vs-geometry-language")), choice);
      assert.equal(await page.locator("html").getAttribute("lang"), choice);
      assert.match(await page.locator("#charset-language").evaluate(el => getComputedStyle(el).fontFamily), /Arial/);
      const russianOption = await page.locator('#charset-language option[value="ru"]').evaluate(el => ({
        lang: el.lang, font: getComputedStyle(el).fontFamily, spacing: getComputedStyle(el).letterSpacing
      }));
      assert.equal(russianOption.lang, "ru");
      assert.match(russianOption.font, /Arial/);
      assert(["0px", "normal"].includes(russianOption.spacing));
    }
    await page.locator("#charset-language").focus();
    await page.keyboard.press("Escape");
    assert.equal(await page.locator("#charset-language").count(), 1);
    if (["fr", "it"].includes(language)) {
      const debugLabelBounds = await page.evaluate(copy => {
        const scene = window.__testGame.scene.getScene("SettingsScene");
        const texts = [];
        const visit = object => {
          if (object.type === "Text") texts.push(object);
          if (Array.isArray(object.list)) object.list.forEach(visit);
        };
        scene.children.list.forEach(visit);
        const label = texts.find(object => object.text === copy);
        return label?.getBounds().right;
      }, catalog[language]["settings.debugModeEnabled"]);
      assert(debugLabelBounds <= 550, `${language} debug label overlaps character tabs: ${debugLabelBounds}`);
    }
    await page.screenshot({ path: `logs/localization-settings-${language}.png` });
    await page.reload();
    await page.waitForFunction(() => window.__testGame?.scene.getScenes(true).length);
    await start("SettingsScene");
    assert.equal(await page.locator("#charset-language").inputValue(), language);
    await page.setViewportSize({ width: 800, height: 600 });
    await page.waitForTimeout(150);
    assert(await page.locator("#charset-language").isVisible());
    await page.screenshot({ path: `logs/localization-settings-${language}-small.png` });
    await page.setViewportSize({ width: 1280, height: 760 });
    await start("CoopScene");
    assert.equal(await page.locator("#charset-language").count(), 0);
    const title = await page.locator(".coop-content h1").innerText();
    assert.equal(title, language === "zh-TW" ? "同場合作" : catalog[language]["coop.title"]);
    await page.locator("#coop-address").fill("http://[");
    await page.locator(".coop-actions button").first().click();
    await page.waitForFunction(() => document.querySelector(".coop-error")?.textContent.length > 0);
    const addressError = await page.locator(".coop-error").innerText();
    if (language === "zh-TW") assert.match(addressError, /請輸入伺服器地址/);
    else assert.equal(addressError, catalog[language]["coop.error.address"]);
    const state = { code: "ABCD", phase: "lobby", levelId: "1-1", levels: ["1-1"], difficulty: 3, maxPlayers: 4,
      players: [{ id: "host", name: "Host", cards: ["A", "X"], ready: false }, { id: "guest", name: "Guest", cards: ["B"], ready: true }] };
    await page.route("**/api/coop/**", route => route.fulfill({ json: route.request().url().endsWith("/create") ? { token: "test", actorId: "host", state } : state }));
    await page.locator("#coop-address").fill(new URL(page.url()).origin);
    await page.locator(".coop-actions button").first().click();
    await page.waitForSelector(".coop-players");
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 760 });
      await page.waitForTimeout(100);
      const overflow = await page.locator(".coop-screen").evaluate(el => el.scrollWidth > el.clientWidth);
      assert.equal(overflow, false, `${language} co-op at ${width}px`);
      await page.screenshot({ path: `logs/localization-coop-${language}-${width}.png` });
    }
    await page.setViewportSize({ width: 1280, height: 760 });
    await page.evaluate(async () => {
      const url = performance.getEntriesByType("resource").map(entry => entry.name).find(url => new URL(url).pathname === "/src/progress.ts");
      const progress = await import(url ?? "/src/progress.ts"); progress.completeAllLevels(); progress.unlockAllCards();
    });
    await start("CardSelectScene", { levelId: "1-1" });
    for (const category of ["uppercase", "lowercase", "ascii"]) {
      const measurements = await page.evaluate(category => {
        const scene = window.__testGame.scene.getScene("CardSelectScene");
        scene.setCardPoolCase(category);
        return scene.cardPoolList.list.filter(obj => obj.type === "Text" && Number.parseFloat(obj.style.fontSize) === 13)
          .map(obj => ({ text: obj.text, width: obj.displayWidth, height: obj.displayHeight }));
      }, category);
      assert(measurements.length, `${language} ${category} cards should be present`);
      for (const m of measurements) assert(m.width <= 92.1 && m.height <= 40.1, JSON.stringify(m));
      await page.screenshot({ path: `logs/localization-cards-${language}-${category}.png` });
    }
    if (["ja", "ru", "es-ES", "pt-BR", "de", "ko", "fr", "it"].includes(language)) {
      await start("MainMenuScene");
      if (language === "ru") {
        const fonts = await page.evaluate(() => {
          const scene = window.__testGame.scene.getScene("MainMenuScene");
          return { menu: scene.items[0].label.style.fontFamily,
            glyph: scene.root.list.find(o => o.type === "Container").list.find(o => o.type === "Container").list[0].list.find(o => o.type === "Text").style.fontFamily };
        });
        assert.match(fonts.menu, /Arial/);
        assert.equal(fonts.glyph, "monospace");
      }
      await page.screenshot({ path: `logs/localization-main-${language}.png` });
      await start("EncyclopediaScene");
      for (const id of ["y", "@", "="]) {
        const overflow = await page.evaluate(id => {
          const panel = window.__testGame.scene.getScene("EncyclopediaScene").panel;
          panel.openTower(id);
          return panel.detail.list.filter(o => o.type === "Text" && o.x + o.displayWidth > panel.detailViewport.width + 1).map(o => o.text);
        }, id);
        assert.deepEqual(overflow, []);
        await page.screenshot({ path: `logs/localization-encyclopedia-${language}-${id === "@" ? "copy" : id === "=" ? "pipe" : id}.png` });
      }
      await page.evaluate(() => window.__testGame.scene.getScene("EncyclopediaScene").panel.openEnemy("chevronLeader"));
      await page.screenshot({ path: `logs/localization-enemy-${language}.png` });
      await start("GameScene", { levelId: "0-1", persistProgress: false, seed: 1 });
      const tutorialOverflow = await page.evaluate(async language => {
        const { messageCatalogs } = await import("/src/localization/catalogs.ts");
        const view = window.__testGame.scene.getScene("GameScene").tutorialView;
        const problems = [];
        for (const [key, value] of Object.entries(messageCatalogs[language])) {
          if (!key.startsWith("tutorial.") || value.length < 35) continue;
          view.setCopy({ lesson: 1, titleKey: "tutorial.welcome.title", bodyKey: key, buttonKey: "tutorial.continue" }, 10, "tutorial.progress");
          if (view.bodyText.height > 224 || view.bodyText.width > 177) problems.push({ key, height: view.bodyText.height, width: view.bodyText.width });
        }
        for (const key of Object.keys(messageCatalogs[language]).filter(key => key.startsWith("tutorial.") && key.endsWith(".title"))) {
          view.setCopy({ lesson: 1, titleKey: key, bodyKey: "tutorial.welcome.body", buttonKey: "tutorial.continue" }, 10, "tutorial.progress");
          if (view.titleText.width > 177 || view.titleText.height > 33) problems.push({ key, titleWidth: view.titleText.width, titleHeight: view.titleText.height });
        }
        view.setCopy({ lesson: 1, titleKey: "tutorial.welcome.title", bodyKey: "tutorial.welcome.body", buttonKey: "tutorial.continue" }, 10, "tutorial.progress");
        return problems;
      }, language);
      assert.deepEqual(tutorialOverflow, []);
      await page.screenshot({ path: `logs/localization-tutorial-${language}.png` });
    }
    await start("GameScene", { levelId: "1-1", selectedCards: ["b", "x", "@"], persistProgress: false, seed: 1 });
    const changed = await page.evaluate(async language => {
      const scene = window.__testGame.scene.getScene("GameScene");
      const before = scene.cardList.cards.map(v => v.statsText.text);
      const url = performance.getEntriesByType("resource").map(entry => entry.name).find(url => new URL(url).pathname === "/src/i18n.ts");
      const { setLanguage } = await import(url ?? "/src/i18n.ts");
      setLanguage(language === "en" ? "zh-CN" : "en"); scene.refreshBattleSettings();
      return { before, after: scene.cardList.cards.map(v => v.statsText.text) };
    }, language);
    assert.notDeepEqual(changed.before, changed.after);
    assert.deepEqual(errors, []);
    await page.close();
    console.log(`${language}: co-op, card bounds and live language refresh passed`);
  }
} finally { await browser.close(); }
