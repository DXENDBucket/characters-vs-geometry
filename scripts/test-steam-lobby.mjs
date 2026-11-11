import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import electron from "electron";
const option = name => process.argv.find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const { _electron } = await import(option("playwright") ? pathToFileURL(option("playwright")).href : "playwright");
const directory = await fs.mkdtemp(path.join(os.tmpdir(), "charset-steam-lobby-"));
const env = { ...process.env, CHARSET_USER_DATA: directory, CHARSET_TEST: "1", CHARSET_STEAM: "1" };
delete env.ELECTRON_RUN_AS_NODE; delete env.CHARSET_DEV_URL;
let app;
try {
  app = await _electron.launch({ executablePath: option("executable") ?? electron,
    args: option("executable") ? ["--steam"] : ["."], env, timeout: 30000 });
  const page = await app.firstWindow(); const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.waitForSelector("canvas", { state: "attached", timeout: 20000 });
  await page.waitForTimeout(1200);
  const bounds = await page.locator("canvas").boundingBox();
  await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height * 365 / 760);
  await page.locator("#coop-code").waitFor({ timeout: 10000 });
  assert.equal(await page.locator("#coop-address").count(), 0);
  await page.getByRole("button", { name: "创建房间", exact: true }).click();
  await page.getByRole("button", { name: "复制房间码", exact: true }).waitFor({ timeout: 30000 });
  const state = await page.evaluate(() => window.charsetDesktop.coop.request("room"));
  assert.match(state.code, /^\d{17,20}$/); assert.equal(state.players.length, 1);
  assert.equal(state.maxPlayers, 4);
  await page.getByRole("button", { name: "复制房间码", exact: true }).click();
  assert.equal(await app.evaluate(({ clipboard }) => clipboard.readText()), state.code);
  await fs.mkdir("logs", { recursive: true });
  await page.screenshot({ path: "logs/steam-lobby.png" });
  await page.getByRole("button", { name: "退出房间", exact: true }).click();
  await page.locator(".coop-screen").waitFor({ state: "detached" });
  assert.deepEqual(errors, []);
  const closed = app.waitForEvent("close", { timeout: 15000 });
  await page.evaluate(() => { setTimeout(() => window.close(), 0); });
  await closed; app = undefined;
  console.log("Real Steam lobby creation, worker room state, desktop UI and leave passed. Two-account P2P still requires a second Steam account.");
} finally {
  if (app) await app.close();
  await fs.rm(directory, { recursive: true, force: true, maxRetries: 20, retryDelay: 200 });
}
