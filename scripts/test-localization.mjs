import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import ts from "typescript";
import { createTypeScriptLoader } from "./helpers/load-typescript.mjs";

const source = ts.createSourceFile("src/i18n.ts", readFileSync("src/i18n.ts", "utf8"), ts.ScriptTarget.Latest, true);
const dictionaries = {};
function visit(node) {
  if (ts.isVariableDeclaration(node) && node.name.getText(source) === "dictionaries") {
    for (const language of node.initializer.properties) {
      const entries = language.initializer.properties.map(p => [p.name.text, p.initializer.text]);
      assert.equal(new Set(entries.map(([key]) => key)).size, entries.length, "Duplicate translation key");
      dictionaries[language.name.text] = Object.fromEntries(entries);
    }
  }
  ts.forEachChild(node, visit);
}
visit(source);
const entries = new Map();
const desktopCalls = [];
const load = createTypeScriptLoader({}, { window: { localStorage: {
  getItem: key => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, value)
}, charsetDesktop: { setLanguage: async value => { desktopCalls.push(value); } } } });
const { t, setLanguage, syncDesktopLanguage } = load("src/i18n.ts");
const { cardSummary } = load("src/cardSummary.ts");
const { allCardDefinitions, getCardDefinition } = load("src/registry/cardDefinitions.ts");

test("both dictionaries have matching keys and placeholders", () => {
  const { en, "zh-CN": zh } = dictionaries;
  assert.deepEqual(Object.keys(en).sort(), Object.keys(zh).sort());
  const params = text => [...text.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort();
  for (const key of Object.keys(en)) {
    assert.deepEqual(params(en[key]), params(zh[key]), key);
    if (!["menu.subtitle", "button.language", "language.zh"].includes(key)) assert.doesNotMatch(en[key], /\p{Script=Han}/u, key);
  }
});

test("card summaries preserve English values, translate prose and keep imitation and numeric symbols intact", () => {
  const before = JSON.stringify(allCardDefinitions);
  for (const card of allCardDefinitions) {
    setLanguage("en"); assert.equal(cardSummary(card), card.stats, card.id);
    setLanguage("zh-CN");
    const value = cardSummary(card);
    assert.doesNotMatch(value, /[A-Z]{3,}/, card.id);
    assert.deepEqual(value.match(/\d+(?:\.\d+)?/g), card.stats.match(/\d+(?:\.\d+)?/g), card.id);
  }
  assert.equal(cardSummary(getCardDefinition("?x")), cardSummary(getCardDefinition("x")));
  assert.equal(cardSummary(getCardDefinition("?")), "模仿 / 冷却×2");
  assert.equal(JSON.stringify(allCardDefinitions), before, "Translations must not mutate combat definitions");
});

test("cooperative UI parameters and wire errors translate without leaking raw errors", () => {
  const { coopErrorMessage } = load("src/multiplayer/coopErrorMessage.ts");
  const { coopAddress } = load("src/multiplayer/coopClient.ts");
  for (const lang of ["en", "zh-CN"]) {
    setLanguage(lang);
    assert.doesNotMatch(t("coop.room", { code: "123", count: 2, max: 4 }), /\{\w+\}/);
    assert.equal(coopErrorMessage(new Error("Room is full or already started")), t("coop.error.full"));
    assert.equal(coopErrorMessage(new Error("Error invoking remote method 'charset:coop-request': Error: Enter the full Steam room number")), t("coop.error.code"));
    assert.equal(coopErrorMessage(new Error("Room version mismatch or host unavailable. Use the same game build.")), t("coop.error.version"));
    assert.equal(coopErrorMessage(new Error("private internal path")), t("coop.error.failed"));
    for (const address of ["", "http://[", "https://user:pass@host", "http://host/path"]) {
      try { coopAddress(address); assert.fail("Address should be rejected"); }
      catch (error) { assert.equal(coopErrorMessage(error), t("coop.error.address")); }
    }
  }
});

test("language changes synchronize immediately and imported language can be resynchronized", async () => {
  desktopCalls.length = 0;
  setLanguage("en"); setLanguage("zh-CN");
  assert.deepEqual(desktopCalls, ["en", "zh-CN"]);
  entries.set("characters-vs-geometry-language", "en");
  await syncDesktopLanguage();
  assert.equal(desktopCalls.at(-1), "en");
});

test("native dialogs follow stored/current language and validate IPC language values", () => {
  const { createDesktopLocale } = createRequire(import.meta.url)("../electron/locale.cjs");
  const locale = createDesktopLocale("zh-TW");
  assert.equal(locale.text("ok"), "确定");
  locale.fromProfile({ "characters-vs-geometry-language": "en" });
  assert.equal(locale.text("exportSave"), "Export Charset Save");
  locale.setLanguage("zh-CN"); assert.equal(locale.text("importReplay"), "导入 Charset 回放");
  assert.throws(() => locale.setLanguage("fr"), /Invalid language/);
  assert.throws(() => locale.setLanguage({}), /Invalid language/);
  locale.fromProfile({}); assert.equal(locale.text("ok"), "确定");
  assert.equal(createDesktopLocale("fr").text("ok"), "OK");
});
