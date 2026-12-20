import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import electron from "electron";
import { createTypeScriptLoader } from "./helpers/load-typescript.mjs";
const option = name => process.argv.find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const { _electron } = await import(option("playwright") ? pathToFileURL(option("playwright")).href : "playwright");
const directory = await fs.mkdtemp(path.join(os.tmpdir(), "charset-steam-smoke-"));
const env = { ...process.env, CHARSET_USER_DATA: directory, CHARSET_TEST: "1", CHARSET_STEAM: "1" };
delete env.ELECTRON_RUN_AS_NODE;
delete env.CHARSET_DEV_URL;
let app;
try {
  const errors = [];
  const launch = async (extraArgs = []) => {
    app = await _electron.launch({ executablePath: option("executable") ?? electron,
      args: option("executable") ? ["--steam", ...extraArgs] : ["."], env, timeout: 30_000 });
    app.process().stderr.on("data", data => process.stderr.write(data));
    console.log("Desktop launched");
    const page = await app.firstWindow();
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => { if (message.type() === "error") console.error(message.text()); });
    await page.waitForSelector("canvas", { state: "attached", timeout: 20_000 });
    await page.waitForTimeout(1000);
    if (option("executable")) {
      assert.equal(await page.evaluate(() => window.charsetDesktop.debugToolsAvailable), false);
      assert.equal(await page.evaluate(() => window.charsetDesktop.musicAvailable), true);
    }
    return page;
  };
  let page = await launch();
  const identity = await page.evaluate(() => window.charsetDesktop.identity);
  console.log("Renderer ready", identity.mode);
  assert.equal(identity.appId, 5595200);
  assert.equal(identity.mode, "steam");
  assert.match(identity.steamId, /^\d{17}$/);
  if (option("executable")) {
    const { musicTracks } = createTypeScriptLoader()("src/audio/music.ts");
    for (const track of Object.values(musicTracks)) {
      await page.evaluate(async src => {
        const audio = new Audio(src);
        audio.muted = true;
        let timer;
        try {
          await Promise.race([audio.play(), new Promise((_, reject) => {
            timer = setTimeout(() => reject(Error("Playback timeout: " + src)), 5000);
          })]);
        } finally {
          clearTimeout(timer);
          audio.pause();
          audio.removeAttribute("src");
          audio.load();
        }
      }, track);
    }
    console.log("Packaged battle music playback passed.");
  }
  // Exercise an actual settings write through the renderer, not just the IPC endpoint.
  const menuBounds = await page.locator("canvas").boundingBox();
  await page.mouse.click(menuBounds.x + menuBounds.width / 2, menuBounds.y + menuBounds.height * 485 / 760);
  await page.waitForTimeout(700);
  await fs.mkdir("logs", { recursive: true });
  await page.screenshot({ path: "logs/steam-settings.png" });
  await page.locator("#charset-language").selectOption("en");
  await page.waitForTimeout(100);
  await page.screenshot({ path: "logs/steam-settings-clicked.png" });
  const closed = app.waitForEvent("close", { timeout: 15_000 });
  await page.evaluate(() => { setTimeout(() => window.close(), 0); });
  await closed;
  console.log("First window closed");
  app = undefined;
  const file = path.join(directory, "SteamSaves", identity.steamId, "state.json");
  const data = JSON.parse(await fs.readFile(file, "utf8"));
  assert.equal(data.entries["characters-vs-geometry-language"], "en");
  page = await launch(["--debug-tools", "--charset-debug-tools"]);
  assert.equal((await page.evaluate(() => window.charsetDesktop.loadProfile())).entries["characters-vs-geometry-language"], "en");
  await fs.mkdir("logs", { recursive: true });
  await page.screenshot({ path: "logs/steam-desktop.png" });
  assert.deepEqual(errors, []);
  const secondClose = app.waitForEvent("close", { timeout: 15_000 });
  await page.evaluate(() => { setTimeout(() => window.close(), 0); });
  await secondClose;
  app = undefined;
  console.log("Steam identity, real settings write, close flush and desktop restart passed.");
} catch (error) {
  console.error("Desktop smoke failed", error);
  throw error;
} finally {
  if (app) await app.close();
  await fs.rm(directory, { recursive: true, force: true, maxRetries: 20, retryDelay: 200 });
}
