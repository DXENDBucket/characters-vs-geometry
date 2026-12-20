const { app, BrowserWindow, Menu, dialog, ipcMain, net, protocol, screen, clipboard } = require("electron");
const path = require("node:path");
const fs = require("node:fs/promises");
const { randomUUID } = require("node:crypto");
const { pathToFileURL } = require("node:url");
const { APP_URL, developmentUrl, allowedNavigation, assetPath, contentSecurityPolicy } = require("./policy.cjs");
const { initializeSteam, syncAchievements } = require("./steam.cjs");
const { createProfileStore, profileDirectory } = require("./profile-store.cjs");
const { createDesktopLocale } = require("./locale.cjs");

const devUrl = app.isPackaged ? undefined : developmentUrl(process.env.CHARSET_DEV_URL);
const profile = process.env.CHARSET_USER_DATA || path.join(app.getPath("appData"), app.isPackaged ? "Charset" : "Charset Dev");
app.setPath("userData", profile);
app.setPath("sessionData", profile);
app.setAppUserModelId("com.charset.game");
protocol.registerSchemesAsPrivileged([{ scheme: "charset", privileges: {
  standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true
} }]);

let mainWindow;
let quitRequested = false;
let identity;
let profileStore;
let steamClient;
let desktopLocale = createDesktopLocale("en");
const desktopText = key => desktopLocale.text(key);

async function createWindow() {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;
  const window = new BrowserWindow({
    title: "Charset", width: Math.min(1280, width), height: Math.min(800, height),
    minWidth: Math.min(800, width), minHeight: Math.min(500, height),
    backgroundColor: "#050505", show: false, autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), nodeIntegration: false,
      backgroundThrottling: process.env.CHARSET_TEST !== "1",
      partition: identity.mode === "steam" ? `persist:steam-${identity.steamId}` : undefined,
      devTools: !app.isPackaged,
      additionalArguments: [`--charset-identity=${JSON.stringify(identity)}`,
        ...(!app.isPackaged ? ["--charset-debug-tools"] : [])],
      contextIsolation: true, sandbox: true, webSecurity: true }
  });
  mainWindow = window;
  const contents = window.webContents;
  let steamCoop;
  const assets = contents.session.protocol;
  if (!await assets.isProtocolHandled("charset")) assets.handle("charset", async request => {
    if (!["GET", "HEAD"].includes(request.method)) return new Response(null, { status: 405 });
    try { return await net.fetch(pathToFileURL(assetPath(path.join(app.getAppPath(), "dist"), request.url)).href); }
    catch { return new Response("Not found", { status: 404 }); }
  });
  const checkSender = event => {
    if (event.sender !== contents || event.senderFrame !== contents.mainFrame || !allowedNavigation(event.senderFrame.url, devUrl)) {
      throw new Error("Untrusted save request");
    }
  };
  ipcMain.handle("charset:load-profile", async event => {
    checkSender(event);
    const result = await profileStore.read();
    desktopLocale.fromProfile(result.entries);
    if (result.recovered) await dialog.showMessageBox(window, { type: "warning", title: "Charset",
      message: desktopText("recovered"), buttons: [desktopText("ok")] });
    return result;
  });
  ipcMain.handle("charset:achievements", (event, earned) => {
    checkSender(event);
    return syncAchievements(steamClient, earned);
  });
  ipcMain.handle("charset:set-language", (event, language) => {
    checkSender(event);
    desktopLocale.setLanguage(language);
  });
  ipcMain.handle("charset:coop-request", async (event, action, data) => {
    checkSender(event);
    if (!steamClient || identity.mode !== "steam") throw Error("Steam multiplayer requires Steam mode");
    if (!steamCoop) {
      const { SteamCoop } = require("./steam-coop.cjs");
      const version = require("./generated/coop-version.json");
      steamCoop = new SteamCoop(steamClient, identity, value => {
        if (!contents.isDestroyed()) contents.send("charset:coop-event", value);
      }, version);
    }
    return steamCoop.request(action, data);
  });
  ipcMain.handle("charset:coop-copy-code", event => {
    checkSender(event);
    if (!steamCoop?.lobby) throw Error("Room is closed");
    clipboard.writeText(String(steamCoop.lobby.id));
  });
  contents.on("render-process-gone", () => { steamCoop?.close(); steamCoop = undefined; });
  let saveErrorShown = false;
  ipcMain.handle("charset:write-profile", async (event, entries) => {
    checkSender(event);
    try { await profileStore.write(entries); saveErrorShown = false; }
    catch (error) {
      if (!saveErrorShown) {
        saveErrorShown = true;
        void dialog.showMessageBox(window, { type: "error", title: "Charset",
          message: desktopText("saveFailed"), buttons: [desktopText("ok")] });
      }
      throw error;
    }
  });
  ipcMain.handle("charset:export-save", async (event, text, kind = "save") => {
    checkSender(event);
    if (!["save", "replay"].includes(kind)) throw new Error("Invalid file kind");
    if (typeof text !== "string" || Buffer.byteLength(text, "utf8") > 32 * 1024 * 1024) throw new Error("Invalid save size");
    const { canceled, filePath } = await dialog.showSaveDialog(window, {
      title: desktopText(kind === "replay" ? "exportReplay" : "exportSave"), defaultPath: `Charset-${kind}-${new Date().toISOString().slice(0, 10)}.json`,
      filters: [{ name: desktopText(kind === "replay" ? "replayFile" : "saveFile"), extensions: ["json"] }]
    });
    if (canceled || !filePath) return false;
    const temporary = `${filePath}.${randomUUID()}.tmp`;
    try { await fs.writeFile(temporary, text, { encoding: "utf8", flag: "wx" }); await fs.rename(temporary, filePath); }
    finally { await fs.rm(temporary, { force: true }); }
    return true;
  });
  ipcMain.handle("charset:import-save", async (event, kind = "save") => {
    checkSender(event);
    if (!["save", "replay"].includes(kind)) throw new Error("Invalid file kind");
    const { canceled, filePaths } = await dialog.showOpenDialog(window, { title: desktopText(kind === "replay" ? "importReplay" : "importSave"),
      properties: ["openFile"], filters: [{ name: desktopText(kind === "replay" ? "replayFile" : "saveFile"), extensions: ["json"] }] });
    if (canceled || !filePaths[0]) return null;
    if ((await fs.stat(filePaths[0])).size > 32 * 1024 * 1024) throw new Error("Save file too large");
    return fs.readFile(filePaths[0], "utf8");
  });
  contents.setWindowOpenHandler(() => ({ action: "deny" }));
  contents.on("will-navigate", (event, url) => { if (!allowedNavigation(url, devUrl)) event.preventDefault(); });
  contents.on("will-redirect", (event, url) => { if (!allowedNavigation(url, devUrl)) event.preventDefault(); });
  contents.on("will-attach-webview", event => event.preventDefault());
  contents.session.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  contents.session.setPermissionCheckHandler(() => false);
  contents.session.webRequest.onHeadersReceived((details, callback) => callback({ responseHeaders: {
    ...details.responseHeaders, "Content-Security-Policy": [contentSecurityPolicy(Boolean(devUrl))]
  } }));
  contents.on("before-input-event", (event, input) => {
    if (input.type !== "keyDown") return;
    if (input.key === "F11" && !input.isAutoRepeat) {
      event.preventDefault(); window.setFullScreen(!window.isFullScreen());
    }
    if (app.isPackaged && (input.key === "F5" || ((input.control || input.meta) && input.key.toLowerCase() === "r"))) event.preventDefault();
    if (!app.isPackaged && input.key === "F12") { event.preventDefault(); contents.toggleDevTools(); }
  });

  let pendingClose = 0;
  let closeCounter = 0;
  let closeTimer;
  let closing = false;
  const finishClose = () => {
    closing = true;
    clearTimeout(closeTimer);
    contents.session.flushStorageData();
    window.close();
  };
  const onCloseReady = (event, requestId, saved) => {
    if (event.sender !== contents || event.senderFrame !== contents.mainFrame ||
        !pendingClose || requestId !== pendingClose || !allowedNavigation(event.senderFrame.url, devUrl)) return;
    clearTimeout(closeTimer);
    pendingClose = 0;
    if (saved === true) finishClose();
    else {
      quitRequested = false;
      void dialog.showMessageBox(window, { type: "error", title: "Charset", message: desktopText("battleSaveFailed"),
        detail: desktopText("stayOpen"), buttons: [desktopText("ok")] });
    }
  };
  ipcMain.on("charset:close-ready", onCloseReady);
  window.on("close", event => {
    if (closing) return;
    event.preventDefault();
    if (pendingClose) return;
    const requestId = ++closeCounter;
    pendingClose = requestId;
    try { contents.send("charset:prepare-close", requestId); }
    catch { /* A crashed renderer falls through to the close-without-saving prompt. */ }
    closeTimer = setTimeout(async () => {
      if (window.isDestroyed() || pendingClose !== requestId) return;
      const { response } = await dialog.showMessageBox(window, { type: "warning", title: "Charset",
        message: desktopText("stillSaving"), detail: desktopText("loseBattle"),
        buttons: [desktopText("keepOpen"), desktopText("closeWithoutSaving")], defaultId: 0, cancelId: 0 });
      if (window.isDestroyed() || pendingClose !== requestId) return;
      pendingClose = 0;
      if (response === 1) finishClose(); else quitRequested = false;
    }, 10_000);
  });
  window.once("closed", () => {
    steamCoop?.close();
    ipcMain.removeHandler("charset:coop-request");
    ipcMain.removeHandler("charset:coop-copy-code");
    clearTimeout(closeTimer);
    ipcMain.removeListener("charset:close-ready", onCloseReady);
    ipcMain.removeHandler("charset:export-save"); ipcMain.removeHandler("charset:import-save");
    ipcMain.removeHandler("charset:load-profile"); ipcMain.removeHandler("charset:write-profile");
    ipcMain.removeHandler("charset:set-language");
    ipcMain.removeHandler("charset:achievements");
    mainWindow = undefined;
  });
  window.once("ready-to-show", () => { if (process.env.CHARSET_TEST !== "1") window.show(); });
  await window.loadURL(devUrl ?? APP_URL);
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => { if (mainWindow) { if (mainWindow.isMinimized()) mainWindow.restore(); mainWindow.show(); mainWindow.focus(); } });
  app.on("before-quit", () => { quitRequested = true; });
  app.on("window-all-closed", () => { if (process.platform !== "darwin" || quitRequested) app.quit(); });
  app.on("activate", () => { if (!mainWindow) void createWindow(); });
  app.whenReady().then(async () => {
    desktopLocale = createDesktopLocale(app.getLocale());
    identity = initializeSteam({ enabled: process.argv.includes("--steam") || process.env.CHARSET_STEAM === "1" || Boolean(process.env.SteamAppId),
      onReady: client => { steamClient = client; } });
    const saveRoot = process.env.CHARSET_USER_DATA || (identity.mode === "steam" ? path.join(app.getPath("appData"), "Charset") : profile);
    profileStore = createProfileStore(profileDirectory(saveRoot, identity));
    console.info(`Charset platform: ${identity.mode}; saves: ${profileDirectory(saveRoot, identity)}`);
    Menu.setApplicationMenu(null);
    await createWindow();
  }).catch(error => {
    console.error("Charset could not start", error);
    if (process.env.CHARSET_TEST !== "1") dialog.showErrorBox(desktopText("startupFailed"), desktopText("startupAdvice") + "\n\n" + String(error));
    app.exit(1);
  });
}
