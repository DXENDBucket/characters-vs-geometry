import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import electron from "electron";
const option = name => process.argv.find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const { _electron } = await import(option("playwright") ? pathToFileURL(option("playwright")).href : "playwright");
const directory = await fs.mkdtemp(path.join(os.tmpdir(), "charset-dpi-"));
const env = { ...process.env, CHARSET_USER_DATA: directory, CHARSET_TEST: "1" };
delete env.ELECTRON_RUN_AS_NODE; delete env.CHARSET_DEV_URL; delete env.SteamAppId; delete env.CHARSET_STEAM;
let app;
try {
  app = await _electron.launch({ executablePath: option("executable") ?? electron,
    args: option("executable") ? [] : ["."], env, timeout: 30000 });
  const page = await app.firstWindow(); const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.waitForSelector("canvas", { state: "attached", timeout: 20000 });
  const metrics = () => page.evaluate(() => {
    const canvas = document.querySelector("canvas"), rect = canvas.getBoundingClientRect();
    return { buffer: [canvas.width, canvas.height], physical: [Math.round(rect.width * devicePixelRatio), Math.round(rect.height * devicePixelRatio)],
      css: [rect.width, rect.height], origin: [rect.left * devicePixelRatio, rect.top * devicePixelRatio], dpr: devicePixelRatio };
  });
  await fs.mkdir("logs", { recursive: true });
  console.log("display", await app.evaluate(({ screen }) => {
    const { size, workAreaSize, scaleFactor } = screen.getPrimaryDisplay(); return { size, workAreaSize, scaleFactor };
  }));
  for (const maximized of [false, true, false]) {
    await app.evaluate(({ BrowserWindow }, value) => {
      const window = BrowserWindow.getAllWindows()[0];
      if (value) window.maximize(); else window.unmaximize();
    }, maximized);
    await page.waitForTimeout(1200);
    const result = await metrics();
    console.log(maximized ? "maximized" : "window", result);
    await page.screenshot({ path: `logs/desktop-dpi-${option("label") ?? "after"}-${maximized ? "maximized" : "window"}.png` });
    if (option("label") !== "before" && result.physical[0] * result.physical[1] <= 4_000_000) {
      assert(result.buffer.every((value, i) => value >= result.physical[i] - 2), "Desktop canvas is being upscaled");
      for (const value of [...result.origin, ...result.css.map(v => v * result.dpr)]) {
        assert(Math.abs(value - Math.round(value)) < .03, "Canvas is composited on fractional device pixels");
      }
    }
  }
  assert.deepEqual(errors, []);
  const closed = app.waitForEvent("close", { timeout: 15000 });
  await page.evaluate(() => { setTimeout(() => window.close(), 0); });
  await closed; app = undefined;
} finally {
  if (app) await app.close();
  await fs.rm(directory, { recursive: true, force: true, maxRetries: 20, retryDelay: 200 });
}
