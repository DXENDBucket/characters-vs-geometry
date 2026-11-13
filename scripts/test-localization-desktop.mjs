import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import electron from "electron";
const option = name => process.argv.find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const { _electron } = await import(option("playwright") ? pathToFileURL(option("playwright")).href : "playwright");
const directory = await fs.mkdtemp(path.join(os.tmpdir(), "charset-locale-"));
const env = { ...process.env, CHARSET_USER_DATA: directory, CHARSET_TEST: "1" };
for (const key of ["ELECTRON_RUN_AS_NODE", "CHARSET_DEV_URL", "CHARSET_STEAM", "SteamAppId"]) delete env[key];
let app;
try {
  app = await _electron.launch({ executablePath: electron, args: ["."], env, timeout: 30000 });
  const page = await app.firstWindow();
  const errors = []; page.on("pageerror", e => errors.push(e.message));
  await page.waitForSelector("canvas", { state: "attached" });
  await app.evaluate(({ dialog }) => {
    globalThis.localeDialogs = [];
    dialog.showSaveDialog = async (_window, options) => { globalThis.localeDialogs.push(options); return { canceled: true }; };
    dialog.showOpenDialog = async (_window, options) => { globalThis.localeDialogs.push(options); return { canceled: true, filePaths: [] }; };
  });
  for (const language of ["zh-CN", "en", "zh-TW", "ja", "ru", "es-ES", "pt-BR", "de", "ko", "fr", "it"]) {
    await page.evaluate(async language => {
      const bridge = window.charsetDesktop;
      await bridge.setLanguage(language);
      await bridge.exportSave("{}"); await bridge.importSave();
      await bridge.exportReplay("{}"); await bridge.importReplay();
    }, language);
  }
  const dialogs = await app.evaluate(() => globalThis.localeDialogs);
  assert.deepEqual(dialogs.map(d => d.title), ["导出 Charset 存档", "导入 Charset 存档", "导出 Charset 回放", "导入 Charset 回放",
    "Export Charset Save", "Import Charset Save", "Export Charset Replay", "Import Charset Replay",
    "匯出 Charset 存檔", "匯入 Charset 存檔", "匯出 Charset 回放", "匯入 Charset 回放",
    "Charsetのセーブを書き出す", "Charsetのセーブを読み込む", "Charsetのリプレイを書き出す", "Charsetのリプレイを読み込む",
    "Экспорт сохранения Charset", "Импорт сохранения Charset", "Экспорт повтора Charset", "Импорт повтора Charset",
    "Exportar partida de Charset", "Importar partida de Charset", "Exportar repetición de Charset", "Importar repetición de Charset",
    "Exportar salvamento do Charset", "Importar salvamento do Charset", "Exportar replay do Charset", "Importar replay do Charset",
    "Charset-Spielstand exportieren", "Charset-Spielstand importieren", "Charset-Wiederholung exportieren", "Charset-Wiederholung importieren",
    "Charset 저장 내보내기", "Charset 저장 가져오기", "Charset 리플레이 내보내기", "Charset 리플레이 가져오기",
    "Exporter une sauvegarde Charset", "Importer une sauvegarde Charset", "Exporter un replay Charset", "Importer un replay Charset",
    "Esporta salvataggio Charset", "Importa salvataggio Charset", "Esporta replay Charset", "Importa replay Charset"]);
  assert.equal(dialogs[0].filters[0].name, "Charset 存档");
  await page.evaluate(async () => {
    await window.charsetDesktop.writeProfile({ "characters-vs-geometry-language": "zh-CN" });
    await window.charsetDesktop.loadProfile();
    await window.charsetDesktop.exportSave("{}");
  });
  assert.equal(await app.evaluate(() => globalThis.localeDialogs.at(-1).title), "导出 Charset 存档");
  await assert.rejects(page.evaluate(() => window.charsetDesktop.setLanguage("invalid")), /Invalid language/);
  assert.deepEqual(errors, []);
  const closed = app.waitForEvent("close", { timeout: 15000 });
  await page.evaluate(() => { setTimeout(() => window.close(), 0); });
  await closed; app = undefined;
  console.log("Native save/replay dialogs, stored language and IPC validation passed");
} finally {
  if (app) await app.close();
  await fs.rm(directory, { recursive: true, force: true, maxRetries: 20, retryDelay: 200 });
}
