import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { createTypeScriptLoader } from "./helpers/load-typescript.mjs";
const require = createRequire(import.meta.url);
const { initializeSteam, APP_ID } = require("../electron/steam.cjs");
const { createProfileStore, profileDirectory, encodeProfile } = require("../electron/profile-store.cjs");
const LANGUAGE = "characters-vs-geometry-language";

test("Steam identity is native-owned; failure never falls back to another profile", () => {
  assert.deepEqual(initializeSteam({ enabled: false, load() { throw Error("Must not load"); } }), { mode: "local" });
  const load = subscribed => () => ({ init(id) {
    assert.equal(id, 5595200);
    return { apps: { isSubscribedApp: id => id === APP_ID && subscribed },
      localplayer: { getSteamId: () => ({ steamId64: 76561198000000001n }), getName: () => "Test" } };
  } });
  assert.equal(initializeSteam({ enabled: true, load: load(true) }).steamId, "76561198000000001");
  assert.throws(() => initializeSteam({ enabled: true, load: load(false) }), /does not own/);
  assert.throws(() => initializeSteam({ enabled: true, load() { throw Error("Offline SDK failure"); } }));
});

test("profile paths are account-isolated and renderer data cannot choose a path", () => {
  const a = profileDirectory("root", { mode: "steam", steamId: "76561198000000001" });
  const b = profileDirectory("root", { mode: "steam", steamId: "76561198000000002" });
  assert.notEqual(a, b);
  assert.notEqual(a, profileDirectory("root", { mode: "local" }));
  assert.throws(() => profileDirectory("root", { mode: "steam", steamId: "../secret" }));
  for (const entries of [null, [], { "../secret": "a" }, { [LANGUAGE]: 5 }, { "charset-survival-v1:../x": "x" }]) {
    assert.throws(() => encodeProfile(entries));
  }
});

test("atomic profiles serialize writes, preserve deletions and recover a damaged file", async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "charset-profile-"));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const store = createProfileStore(dir);
  assert.equal((await store.read()).entries, null);
  await Promise.all([store.write({ [LANGUAGE]: "en" }), store.write({ [LANGUAGE]: "zh-CN" })]);
  assert.deepEqual((await createProfileStore(dir).read()).entries, { [LANGUAGE]: "zh-CN" });
  await fs.writeFile(path.join(dir, "state.json"), "broken");
  const recovered = createProfileStore(dir);
  assert.deepEqual(await recovered.read(), { entries: { [LANGUAGE]: "en" }, recovered: true });
  await recovered.write({ [LANGUAGE]: "en" });
  assert.equal((await createProfileStore(dir).read()).recovered, false);
  await recovered.write({});
  assert.deepEqual((await createProfileStore(dir).read()).entries, {});
  assert.deepEqual((await fs.readdir(dir)).sort(), ["backups", "state.json"]);
  await fs.writeFile(path.join(dir, "state.json"), '{"format":"charset-desktop-profile","version":2}');
  await assert.rejects(createProfileStore(dir).read(), /Unsupported/);
});

test("unrecoverable or future profiles stop loading instead of creating an empty save", async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "charset-profile-"));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  await fs.writeFile(path.join(dir, "state.json"), '{"format":"future","version":99}');
  await assert.rejects(createProfileStore(dir).read());
});

function fixture(bridge) {
  const browser = { getItem: () => "browser-only" };
  const load = createTypeScriptLoader({}, { window: { localStorage: browser, charsetDesktop: bridge } });
  return { storage: load("src/storage.ts"), browser };
}

test("browser storage stays unchanged; Steam does not inherit browser progress", async () => {
  const web = fixture();
  await web.storage.initializeGameStorage();
  assert.equal(web.storage.gameStorage(), web.browser);
  const writes = [];
  const { storage } = fixture({ identity: { mode: "steam" }, loadProfile: async () => ({ entries: null }),
    writeProfile: async entries => { writes.push(entries); } });
  await storage.initializeGameStorage();
  assert.equal(storage.gameStorage().getItem(LANGUAGE), null);
  storage.gameStorage().setItem(LANGUAGE, "en");
  storage.gameStorage().setItem(LANGUAGE, "zh-CN");
  await storage.flushGameStorage();
  assert.deepEqual(writes, [{ [LANGUAGE]: "zh-CN" }]);
});

test("standalone desktop migrates only once and persists the imported profile", async () => {
  const writes = [];
  const { storage, browser } = fixture({ identity: { mode: "local" }, loadProfile: async () => ({ entries: null }),
    writeProfile: async entries => { writes.push(entries); } });
  await storage.initializeGameStorage((source, target) => {
    assert.equal(source, browser);
    target.setItem(LANGUAGE, "zh-CN");
  });
  assert.deepEqual(writes, [{ [LANGUAGE]: "zh-CN" }]);
  const existing = fixture({ identity: { mode: "local" }, loadProfile: async () => ({ entries: {} }) });
  await existing.storage.initializeGameStorage(() => { throw Error("Must not remigrate a deliberately empty save"); });
  assert.equal(existing.storage.gameStorage().length, 0);
});

test("a recovered backup repairs the cloud file before starting the game", async () => {
  const writes = [];
  const { storage } = fixture({ identity: { mode: "steam" },
    loadProfile: async () => ({ entries: { [LANGUAGE]: "en" }, recovered: true }),
    writeProfile: async entries => { writes.push(entries); } });
  await storage.initializeGameStorage();
  assert.deepEqual(writes, [{ [LANGUAGE]: "en" }]);
});

test("close waits for changes during an ongoing save, and failed writes are retried", async () => {
  let release;
  let fail = false;
  const writes = [];
  const { storage } = fixture({ identity: { mode: "steam" }, loadProfile: async () => ({ entries: {} }),
    writeProfile: async entries => {
      if (fail) throw Error("Disk full");
      writes.push(entries);
      if (writes.length === 1) await new Promise(resolve => { release = resolve; });
    } });
  await storage.initializeGameStorage();
  storage.gameStorage().setItem(LANGUAGE, "en");
  const flush = storage.flushGameStorage();
  storage.gameStorage().setItem(LANGUAGE, "zh-CN");
  release();
  await flush;
  assert.deepEqual(writes, [{ [LANGUAGE]: "en" }, { [LANGUAGE]: "zh-CN" }]);
  fail = true;
  storage.gameStorage().removeItem(LANGUAGE);
  await assert.rejects(storage.flushGameStorage(), /Disk full/);
  fail = false;
  await storage.flushGameStorage();
  assert.deepEqual(writes.at(-1), {});
});
