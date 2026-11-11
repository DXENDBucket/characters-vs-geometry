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

test("Japanese covers every UI key and inline template without changing parameters", () => {
  const { japaneseMessages } = load("src/localization/japanese.ts");
  const { japaneseInline } = load("src/localization/japaneseInline.ts");
  const params = text => [...text.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort();
  for (const [key, source] of Object.entries(dictionaries.en)) {
    assert.equal(typeof japaneseMessages[key], "string", `Missing Japanese: ${key}`);
    assert.deepEqual(params(japaneseMessages[key]), params(source), key);
  }
  for (const [source, translation] of Object.entries(japaneseInline)) {
    assert(translation.length > 0, source);
    assert.deepEqual(params(translation), params(source), source);
  }
  setLanguage("ja");
  assert.equal(t("menu.singlePlayer"), "シングルプレイ");
  assert.match(t("coop.room", { code: "测试房间", count: 2, max: 4 }), /测试房间/);
  assert.equal(load("src/i18n.ts").localizedEnglish("Auto · {0}/s", [1.2]), "自動 · 1.2/秒");
  assert.equal(load("src/i18n.ts").localizedEnglish("Auto · {0}/s", ["{1}"]), "自動 · {1}/秒");
});

test("inline localization calls have Japanese translations", () => {
  const { japaneseInline } = load("src/localization/japaneseInline.ts");
  for (const file of ["encyclopedia.ts", "wordEncyclopedia.ts", "encyclopediaDetails.ts", "enemyEncyclopediaDetails.ts",
    "bossEncyclopediaDetails.ts", "encyclopediaSections.ts", "encyclopediaRanges.ts", "render/encyclopediaPanel.ts", "scenes/CardSelectScene.ts"]) {
    const source = ts.createSourceFile(file, readFileSync(`src/${file}`, "utf8"), ts.ScriptTarget.Latest, true);
    const visit = node => {
      if (ts.isCallExpression(node) && node.expression.getText(source) === "j" && ts.isStringLiteral(node.arguments[0])) {
        assert(Object.hasOwn(japaneseInline, node.arguments[0].text), `${file}: ${node.arguments[0].text}`);
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
});

test("Japanese catalog switches back cleanly, preserves rules and keeps related mechanics", () => {
  const entryLoad = createTypeScriptLoader({ phaser: { default: {} }, "src/render/unitShapes.ts": {} }, {
    window: { localStorage: { getItem: key => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, value) } }
  });
  setLanguage("ja");
  const e = entryLoad("src/encyclopedia.ts");
  const { enemyContactRange } = entryLoad("src/enemyEncyclopediaDetails.ts");
  const { rangeLabel } = entryLoad("src/encyclopediaRanges.ts");
  assert.equal(rangeLabel(enemyContactRange), "接触・ブロック対象");
  assert(e.mechanicLinksForEntry(e.towerEncyclopediaEntry("d")).includes("sunder"));
  assert(e.mechanicLinksForEntry(e.towerEncyclopediaEntry("y")).includes("burning"));
  assert.match(e.towerEncyclopediaEntry("i").description, /凍結/);
  const words = entryLoad("src/wordEncyclopedia.ts").wordEncyclopediaEntries();
  assert.equal(words.find(e => e.word === "FIRE").title, "FIRE");
  const card = e.towerEncyclopediaEntry("x").card;
  setLanguage("en");
  assert.equal(rangeLabel(enemyContactRange), "Contact / blocking target");
  assert.match(e.towerEncyclopediaEntry("i").description, /Freeze/);
  assert.equal(e.towerEncyclopediaEntry("x").card, card);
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
  for (const lang of ["en", "zh-CN", "zh-TW", "ja"]) {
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
  assert.equal(locale.text("ok"), "確定");
  locale.fromProfile({ "characters-vs-geometry-language": "en" });
  assert.equal(locale.text("exportSave"), "Export Charset Save");
  locale.setLanguage("zh-CN"); assert.equal(locale.text("importReplay"), "导入 Charset 回放");
  locale.setLanguage("ja"); assert.equal(locale.text("importReplay"), "Charsetのリプレイを読み込む");
  assert.throws(() => locale.setLanguage("fr"), /Invalid language/);
  assert.throws(() => locale.setLanguage({}), /Invalid language/);
  locale.fromProfile({}); assert.equal(locale.text("ok"), "確定");
  assert.equal(createDesktopLocale("fr").text("ok"), "OK");
});

test("Chinese system locales choose a script while an explicit saved choice wins", () => {
  const { languageForLocale, isLanguage } = load("src/localization/languages.ts");
  const { createDesktopLocale } = createRequire(import.meta.url)("../electron/locale.cjs");
  for (const [locale, expected] of [["zh", "zh-CN"], ["zh-CN", "zh-CN"], ["zh-SG", "zh-CN"],
    ["zh-TW", "zh-TW"], ["zh-HK", "zh-TW"], ["zh_MO", "zh-TW"], ["zh-Hant", "zh-TW"],
    ["zh-Hans-TW", "zh-CN"], ["zh-Hant-CN", "zh-TW"], ["en-US", "en"], ["de", "en"], ["ja-JP", "ja"], ["ja", "ja"]]) {
    assert.equal(languageForLocale(locale), expected);
    assert.equal(createDesktopLocale(locale).text("ok"), ["en", "ja"].includes(expected) ? "OK" : expected === "zh-TW" ? "確定" : "确定");
  }
  assert.equal(isLanguage("zh-TW"), true); assert.equal(isLanguage("zh-HK"), false);
  const fresh = createTypeScriptLoader({}, { navigator: { language: "zh-TW" }, window: {
    localStorage: { getItem: () => "zh-CN" }
  } });
  assert.equal(fresh("src/i18n.ts").getLanguage(), "zh-CN");
});

test("traditional UI conversion preserves placeholders, user text, symbols and word spelling", () => {
  const { traditionalChinese } = load("src/localization/traditionalChinese.ts");
  setLanguage("zh-TW");
  assert.equal(t("app.title"), "字裡行間");
  assert.equal(t("coop.address"), "伺服器地址");
  assert.equal(t("coop.exit"), "退出連線");
  assert.match(t("coop.room", { code: "测试房间", count: 2, max: 4 }), /测试房间/);
  assert.equal(traditionalChinese("回复生命值，默认存储字符"), "回復生命值，預設儲存字元");
  const tokens = "Charset AXE FIRE ICE CARE RISK 1-T1 AE-EX-2 @ # & 30% {count}";
  assert.equal(traditionalChinese(tokens), tokens);
  for (const key of Object.keys(dictionaries["zh-CN"])) assert.doesNotMatch(t(key), /undefined/);
});

test("traditional and Japanese languages round-trip save archives", () => {
  const archive = load("src/saveArchive.ts");
  const storage = () => {
    const values = new Map();
    return { get length() { return values.size; }, key: i => [...values.keys()][i] ?? null,
      getItem: k => values.get(k) ?? null, setItem: (k, v) => values.set(k, v), removeItem: k => values.delete(k) };
  };
  const from = storage(), to = storage();
  for (const language of ["zh-TW", "ja"]) {
    from.setItem("characters-vs-geometry-language", language);
    archive.importSaveArchive(archive.exportSaveArchive(from), to);
    assert.equal(to.getItem("characters-vs-geometry-language"), language);
  }
});

test("traditional encyclopedias preserve entries, mechanics links and combat definitions", () => {
  const entryLoad = createTypeScriptLoader({ phaser: { default: {} }, "src/render/unitShapes.ts": {} }, {
    window: { localStorage: { getItem: key => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, value) } }
  });
  const encyclopedia = entryLoad("src/encyclopedia.ts");
  const { wordEncyclopediaEntries } = entryLoad("src/wordEncyclopedia.ts");
  const { towerDetailSections } = entryLoad("src/encyclopediaDetails.ts");
  const { traditionalChinese: convert } = entryLoad("src/localization/traditionalChinese.ts");
  const all = () => [...encyclopedia.towerEncyclopediaEntries(), ...encyclopedia.enemyEncyclopediaEntries(),
    ...encyclopedia.mechanicEncyclopediaEntries(), ...wordEncyclopediaEntries()];
  setLanguage("zh-CN"); const simplified = all();
  const links = simplified.map(e => encyclopedia.mechanicLinksForEntry(e));
  setLanguage("zh-TW"); const traditional = all();
  assert.equal(traditional.length, simplified.length);
  for (const [i, entry] of traditional.entries()) {
    assert.equal(entry.title, convert(simplified[i].title));
    assert.equal(entry.description, convert(simplified[i].description));
    assert.deepEqual(entry.lines, simplified[i].lines.map(convert));
    assert.equal(entry.card, simplified[i].card);
    assert.equal(entry.word, simplified[i].word);
    assert.deepEqual(encyclopedia.mechanicLinksForEntry(entry), links[i], entry.title);
    if (entry.card) {
      const sections = towerDetailSections(entry.card, 20, entry.description);
      for (const section of sections) {
        assert.equal(section.title, convert(section.title));
        for (const field of section.fields) {
          assert.equal(field.label, convert(field.label));
          assert.equal(field.value, convert(field.value));
        }
      }
    }
  }
});
