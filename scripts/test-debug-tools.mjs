import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { test } from "node:test";
import { createTypeScriptLoader } from "./helpers/load-typescript.mjs";

function fixture(desktop) {
  const entries = new Map([["characters-vs-geometry-preferences", JSON.stringify({ debugMode: true })]]);
  const window = { localStorage: {
    getItem: key => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value)
  }, ...(desktop ? { charsetDesktop: desktop } : {}) };
  const load = createTypeScriptLoader({}, { window });
  return { tools: load("src/settings/debugTools.ts"), prefs: load("src/settings/preferences.ts") };
}

test("production web ignores saved debug mode and attempts to enable it", () => {
  const { tools, prefs } = fixture();
  assert.equal(tools.areDebugToolsAvailable(), false);
  assert.equal(prefs.isDebugModeEnabled(), false);
  prefs.setDebugModeEnabled(true);
  prefs.reloadPreferences();
  assert.equal(prefs.isDebugModeEnabled(), false);
});

test("web development enables the setting without changing production defaults", () => {
  const { tools, prefs } = fixture();
  tools.configureDebugTools(true);
  assert.equal(prefs.isDebugModeEnabled(), true);
  prefs.setDebugModeEnabled(false);
  assert.equal(prefs.isDebugModeEnabled(), false);
  prefs.setDebugModeEnabled(true);
  assert.equal(prefs.isDebugModeEnabled(), true);
  tools.configureDebugTools(false);
  assert.equal(prefs.isDebugModeEnabled(), false);
});

test("desktop capability takes precedence, including old bridges without a capability", () => {
  for (const desktop of [{}, { debugToolsAvailable: false }, { debugToolsAvailable: true }]) {
    const { tools, prefs } = fixture(desktop);
    tools.configureDebugTools(true);
    assert.equal(prefs.isDebugModeEnabled(), desktop.debugToolsAvailable === true);
    prefs.setDebugModeEnabled(true);
    prefs.reloadPreferences();
    assert.equal(prefs.isDebugModeEnabled(), desktop.debugToolsAvailable === true);
  }
});

test("preload exposes only the main-process debug capability flag", () => {
  for (const argv of [[], ["--debug-tools"], ["--charset-debug-tools"]]) {
    let bridge;
    runInNewContext(readFileSync(new URL("../electron/preload.cjs", import.meta.url), "utf8"), {
      require: () => ({ contextBridge: { exposeInMainWorld: (_name, value) => { bridge = value; } },
        ipcRenderer: { on() {} } }),
      process: { argv, versions: {}, platform: "win32", arch: "x64" }
    });
    assert.equal(bridge.debugToolsAvailable, argv.includes("--charset-debug-tools"));
  }
});
