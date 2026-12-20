const { contextBridge, ipcRenderer } = require("electron");

let prepareClose = () => false;
ipcRenderer.on("charset:prepare-close", async (_event, requestId) => {
  let saved = false;
  try { saved = await prepareClose() !== false; } catch { /* Keep the window open on save errors. */ }
  ipcRenderer.send("charset:close-ready", requestId, saved);
});

contextBridge.exposeInMainWorld("charsetDesktop", {
  musicAvailable: true,
  debugToolsAvailable: process.argv.includes("--charset-debug-tools"),
  coop: Object.freeze({
    copyCode: () => ipcRenderer.invoke("charset:coop-copy-code"),
    request: (action, data) => ipcRenderer.invoke("charset:coop-request", action, data),
    subscribe: callback => {
      if (typeof callback !== "function") throw new TypeError("Expected a Steam event handler");
      const handler = (_event, value) => callback(value);
      ipcRenderer.on("charset:coop-event", handler);
      return () => ipcRenderer.removeListener("charset:coop-event", handler);
    }
  }),
  identity: Object.freeze(JSON.parse(process.argv.find(arg => arg.startsWith("--charset-identity="))?.slice("--charset-identity=".length) ?? '{"mode":"local"}')),
  loadProfile: () => ipcRenderer.invoke("charset:load-profile"),
  syncAchievements: earned => ipcRenderer.invoke("charset:achievements", earned),
  setLanguage: language => ipcRenderer.invoke("charset:set-language", language),
  writeProfile: entries => ipcRenderer.invoke("charset:write-profile", entries),
  exportSave: text => ipcRenderer.invoke("charset:export-save", text),
  importSave: () => ipcRenderer.invoke("charset:import-save"),
  exportReplay: text => ipcRenderer.invoke("charset:export-save", text, "replay"),
  importReplay: () => ipcRenderer.invoke("charset:import-save", "replay"),
  runtime: Object.freeze({ electron: process.versions.electron, chromium: process.versions.chrome,
    v8: process.versions.v8, platform: process.platform, arch: process.arch }),
  onBeforeClose: callback => {
    if (typeof callback !== "function") throw new TypeError("Expected a close handler");
    prepareClose = callback;
  }
});
