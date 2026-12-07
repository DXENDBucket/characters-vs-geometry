import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import { execFileSync } from "node:child_process";
import ts from "typescript";
import { createTypeScriptLoader } from "./helpers/load-typescript.mjs";

const dictionaries = {};
for (const language of readdirSync("src/localization/catalogs")) {
  dictionaries[language] = {};
  for (const file of readdirSync(`src/localization/catalogs/${language}`)) {
    const text = readFileSync(`src/localization/catalogs/${language}/${file}`, "utf8");
    const source = ts.parseJsonText(file, text);
    const properties = source.statements[0].expression.properties;
    const keys = properties.map(property => property.name.text);
    assert.equal(new Set(keys).size, keys.length, `${language}/${file}: duplicate key`);
    const messages = JSON.parse(text);
    for (const key of keys) assert(!Object.hasOwn(dictionaries[language], key), `${language}: duplicate ${key}`);
    Object.assign(dictionaries[language], messages);
  }
}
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
    assert(!key.endsWith(".keywords"), "Mechanic links must not depend on translated keywords");
    if (!["menu.subtitle", "button.language", "language.zh"].includes(key)) assert.doesNotMatch(en[key], /\p{Script=Han}/u, key);
  }
});

test("all full catalogs have matching semantic keys and parameters", () => {
  const params = text => [...text.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort();
  for (const language of Object.keys(dictionaries).filter(language => !["en", "zh-TW"].includes(language))) {
    assert.deepEqual(Object.keys(dictionaries[language]).sort(), Object.keys(dictionaries.en).sort());
    for (const [key, source] of Object.entries(dictionaries.en)) {
      assert.equal(typeof dictionaries[language][key], "string", `${language}: ${key}`);
      assert.deepEqual(params(dictionaries[language][key]), params(source), `${language}: ${key}`);
    }
  }
  for (const [key, value] of Object.entries(dictionaries["zh-TW"])) {
    assert(Object.hasOwn(dictionaries.en, key), `Unknown traditional override: ${key}`);
    assert.deepEqual(params(value), params(dictionaries.en[key]), key);
    setLanguage("zh-TW"); assert.equal(t(key), value);
  }
  setLanguage("ja");
  assert.equal(t("menu.singlePlayer"), "シングルプレイ");
  assert.match(t("coop.room", { code: "测试房间", count: 2, max: 4 }), /测试房间/);
  assert.equal(t("common.autoRecovery", { regen: 1.2 }), "自動（1.2/秒）");
  assert.equal(t("common.autoRecovery", { regen: "{count}" }), "自動（{count}/秒）");
  assert.match(t("coop.room", { code: "{count}", count: 2, max: 4 }), /\{count\}/);
  assert.equal(load("src/i18n.ts").tDynamic("missing.key"), "missing.key");
});

test("catalog imports are current and static translation calls provide every parameter", () => {
  execFileSync(process.execPath, ["scripts/build-localization-catalogs.mjs", "--check"]);
  const scan = directory => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const file = `${directory}/${entry.name}`;
      if (entry.isDirectory()) { scan(file); continue; }
      if (!file.endsWith(".ts")) continue;
      const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);
      const visit = node => {
        if (ts.isCallExpression(node) && node.expression.getText(source) === "t" && ts.isStringLiteral(node.arguments[0])) {
          const key = node.arguments[0].text;
          assert(Object.hasOwn(dictionaries.en, key), `${file}: unknown key ${key}`);
          const needed = new Set([...dictionaries.en[key].matchAll(/\{(\w+)\}/g)].map(match => match[1]));
          const params = node.arguments[1];
          if (!params || ts.isObjectLiteralExpression(params)) {
            const supplied = new Set(params?.properties.map(property => property.name?.getText(source)) ?? []);
            for (const name of needed) assert(supplied.has(name), `${file}: ${key} requires {${name}}`);
          }
        }
        ts.forEachChild(node, visit);
      };
      visit(source);
    }
  };
  scan("src");
});

test("encyclopedia code only references catalog identifiers, not bilingual prose", () => {
  for (const file of ["encyclopedia.ts", "wordEncyclopedia.ts", "encyclopediaDetails.ts", "enemyEncyclopediaDetails.ts",
    "bossEncyclopediaDetails.ts", "encyclopediaSections.ts", "encyclopediaRanges.ts", "render/encyclopediaPanel.ts", "scenes/CardSelectScene.ts"]) {
    const source = ts.createSourceFile(file, readFileSync(`src/${file}`, "utf8"), ts.ScriptTarget.Latest, true);
    const visit = node => {
      if (ts.isCallExpression(node) && node.expression.getText(source) === "t" && ts.isStringLiteral(node.arguments[0])) {
        assert(Object.hasOwn(dictionaries.en, node.arguments[0].text), `${file}: ${node.arguments[0].text}`);
      }
      if (ts.isImportDeclaration(node) && node.moduleSpecifier.text.endsWith("i18n")) assert.doesNotMatch(node.getText(source), /localizedText|localizedEnglish/);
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
  for (const lang of Object.keys(dictionaries)) {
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
  assert.throws(() => locale.setLanguage("invalid"), /Invalid language/);
  assert.throws(() => locale.setLanguage({}), /Invalid language/);
  locale.fromProfile({}); assert.equal(locale.text("ok"), "確定");
  assert.equal(createDesktopLocale("und").text("ok"), "OK");
});

test("Chinese system locales choose a script while an explicit saved choice wins", () => {
  const { languageForLocale, isLanguage } = load("src/localization/languages.ts");
  const { createDesktopLocale } = createRequire(import.meta.url)("../electron/locale.cjs");
  for (const [locale, expected] of [["zh", "zh-CN"], ["zh-CN", "zh-CN"], ["zh-SG", "zh-CN"],
    ["zh-TW", "zh-TW"], ["zh-HK", "zh-TW"], ["zh_MO", "zh-TW"], ["zh-Hant", "zh-TW"],
    ["zh-Hans-TW", "zh-CN"], ["zh-Hant-CN", "zh-TW"], ["en-US", "en"], ["und", "en"], ["ja-JP", "ja"], ["ja", "ja"]]) {
    assert.equal(languageForLocale(locale), expected);
    assert.equal(createDesktopLocale(locale).text("ok"), ["en", "ja"].includes(expected) ? "OK" : expected === "zh-TW" ? "確定" : "确定");
  }
  assert.equal(isLanguage("zh-TW"), true); assert.equal(isLanguage("zh-HK"), false);
  const fresh = createTypeScriptLoader({}, { navigator: { language: "zh-TW" }, window: {
    localStorage: { getItem: () => "zh-CN" }
  } });
  assert.equal(fresh("src/i18n.ts").getLanguage(), "zh-CN");
});

test("one language registry drives web registration, native dialogs and locale detection", () => {
  const registry = JSON.parse(readFileSync("src/localization/languageRegistry.json", "utf8"));
  const { LANGUAGES, DEFAULT_LANGUAGE } = load("src/localization/languages.ts");
  assert.deepEqual(LANGUAGES, registry.languages);
  assert.equal(DEFAULT_LANGUAGE, registry.defaultLanguage);
  assert.deepEqual(Object.keys(dictionaries).sort(), LANGUAGES.map(language => language.id).sort());
  const { createDesktopLocale } = createRequire(import.meta.url)("../electron/locale.cjs");
  for (const language of LANGUAGES) {
    const native = createDesktopLocale("unknown"); native.setLanguage(language.id);
    assert.equal(native.text("ok"), dictionaries[language.id]["desktop.ok"]);
    assert(Intl.DateTimeFormat.supportedLocalesOf(language.locale).length > 0);
  }
  const extended = { ...registry, languages: [...registry.languages, {
    id: "nl", label: "Nederlands", locale: "nl-NL", matches: [{ pattern: "^nl(?:-|$)", priority: 0 }]
  }] };
  const web = createTypeScriptLoader({ "src/localization/registeredLanguages.ts": { languageRegistry: extended } })("src/localization/languages.ts");
  assert.equal(web.languageForLocale("nl_NL"), "nl");
  assert.equal(web.isLanguage("nl"), true);
  const nativeModule = { exports: {} }, nativeRequire = createRequire(new URL("../electron/locale.cjs", import.meta.url));
  new Function("require", "module", readFileSync("electron/locale.cjs", "utf8"))(specifier => {
    if (specifier.endsWith("/languageRegistry.json")) return extended;
    if (specifier.endsWith("/nl/desktop.json")) return { "desktop.ok": "Akkoord" };
    return nativeRequire(specifier);
  }, nativeModule);
  assert.equal(nativeModule.exports.createDesktopLocale("nl-NL").text("ok"), "Akkoord");
  const builder = JSON.parse(readFileSync("electron-builder.json", "utf8"));
  assert(builder.files.includes("src/localization/languageRegistry.json"));
  assert(builder.files.includes("src/localization/catalogs/*/desktop.json"));
});

test("save and replay dates use the selected game locale without modifying timestamps", () => {
  const { formatDateTime } = load("src/localization/dateTime.ts");
  const { LANGUAGES } = load("src/localization/languages.ts");
  const date = new Date("2026-11-12T07:08:09Z"), timestamp = date.getTime();
  for (const { id, locale } of LANGUAGES) {
    setLanguage(id);
    const expected = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "medium" }).format(date);
    assert.equal(formatDateTime(date), expected);
    assert.equal(formatDateTime(timestamp), expected);
    assert.equal(formatDateTime(date.toISOString()), expected);
    assert.equal(date.getTime(), timestamp);
  }
  assert.equal(formatDateTime("not a date"), "/");
  assert.equal(formatDateTime(NaN), "/");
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

test("non-English language choices round-trip save archives", () => {
  const archive = load("src/saveArchive.ts");
  const storage = () => {
    const values = new Map();
    return { get length() { return values.size; }, key: i => [...values.keys()][i] ?? null,
      getItem: k => values.get(k) ?? null, setItem: (k, v) => values.set(k, v), removeItem: k => values.delete(k) };
  };
  const from = storage(), to = storage();
  for (const language of ["zh-TW", "ja", "ru", "es-ES", "pt-BR", "de", "ko", "fr", "it"]) {
    from.setItem("characters-vs-geometry-language", language);
    archive.importSaveArchive(archive.exportSaveArchive(from), to);
    assert.equal(to.getItem("characters-vs-geometry-language"), language);
  }
});

test("Russian covers every module, keeps terminology, symbols and localized native dialogs", () => {
  const ru = dictionaries.ru;
  const unchanged = new Set(["app.title", "menu.subtitle", "format.supplement", "format.listSeparator",
    "format.laneSeparator", "enemy.rankedName", "enemy.dollar", "enemy.dollar2", "enemy.dollar3", "credits.inspirationBody"]);
  for (const [key, value] of Object.entries(ru)) {
    assert(value.trim() || key.startsWith("format."), key);
    if (!unchanged.has(key)) assert.match(value, /\p{Script=Cyrillic}/u, key);
  }
  setLanguage("ru");
  assert.equal(t("menu.singlePlayer"), "ОДИНОЧНАЯ ИГРА");
  assert.equal(t("label.hp"), "ОЗ");
  assert.equal(t("label.atk"), "АТК");
  assert.equal(t("label.mr"), "СМ");
  assert.equal(t("mechanic.sp.title"), "Очки навыка (ОН)");
  assert.equal(t("common.autoRecovery", { regen: 1.2 }), "Авто (1.2/с)");
  assert.match(t("coop.room", { code: "{count}", count: 2, max: 4 }), /\{count\}/);
  const { languageForLocale } = load("src/localization/languages.ts");
  const { createDesktopLocale } = createRequire(import.meta.url)("../electron/locale.cjs");
  for (const locale of ["ru", "ru-RU", "ru_BY"]) {
    assert.equal(languageForLocale(locale), "ru");
    assert.equal(createDesktopLocale(locale).text("exportSave"), "Экспорт сохранения Charset");
  }
  const before = JSON.stringify(allCardDefinitions);
  for (const card of allCardDefinitions) {
    const summary = cardSummary(card);
    assert.deepEqual(summary.match(/\d+(?:\.\d+)?/g), card.stats.match(/\d+(?:\.\d+)?/g), card.id);
  }
  assert.equal(JSON.stringify(allCardDefinitions), before);
  const entryLoad = createTypeScriptLoader({ phaser: { default: {} }, "src/render/unitShapes.ts": {} }, {
    window: { localStorage: { getItem: () => "ru", setItem() {} } }
  });
  const encyclopedia = entryLoad("src/encyclopedia.ts");
  assert(encyclopedia.mechanicLinksForEntry(encyclopedia.towerEncyclopediaEntry("d")).includes("sunder"));
  assert.match(encyclopedia.towerEncyclopediaEntry("i").description, /замораживает/);
  const words = entryLoad("src/wordEncyclopedia.ts").wordEncyclopediaEntries();
  assert.equal(words.find(entry => entry.word === "FIRE").title, "FIRE");
  const { towerDetailSections } = entryLoad("src/encyclopediaDetails.ts");
  const { enemyDetailSections } = entryLoad("src/enemyEncyclopediaDetails.ts");
  const { bossDetailSections, bossPreviewLimit } = entryLoad("src/bossEncyclopediaDetails.ts");
  const { enemyKindAtRank, enemyFamily } = entryLoad("src/registry/enemies.ts");
  const untranslated = [];
  const check = value => {
    const prose = value.replace(/\b(?:ASCII|DEL|NUL|CHARSET|Charset|Words|FIRE|CHAIN|ICE|CARE|CAST|LINK|WALL|RISK|AXE|Shift|Ctrl|[IVXLCDM]+)\b/g, "");
    if (/[A-Za-z]{3,}/.test(prose)) untranslated.push(value);
  };
  const checkSections = sections => {
    for (const section of sections) {
      check(section.title); check(section.tag); if (section.description) check(section.description);
      for (const field of section.fields) { check(field.label); check(field.value); }
      for (const range of section.ranges ?? []) { check(range.caption); check(range.labelText); }
    }
  };
  for (const entry of [...encyclopedia.towerEncyclopediaEntries(), ...encyclopedia.enemyEncyclopediaEntries(),
    ...encyclopedia.mechanicEncyclopediaEntries(), ...words]) {
    check(entry.title); entry.lines.forEach(check); check(entry.description);
    if (entry.card) {
      check(encyclopedia.towerUpgradeText(entry.card.id));
      for (const level of [1, 2, 30]) checkSections(towerDetailSections(entry.card, level, entry.description));
    }
    if (entry.enemyKind) for (const rank of [1, 2, 3, 99]) checkSections(enemyDetailSections(enemyKindAtRank(enemyFamily(entry.enemyKind), rank), entry.description));
    if (entry.icon) for (let rank = 1; rank <= Math.min(4, bossPreviewLimit(entry.icon)); rank++) checkSections(bossDetailSections(entry.icon, rank));
  }
  assert.deepEqual(untranslated, [], "Russian encyclopedia must not fall back to English prose");
  setLanguage("en");
  assert.equal(t("menu.singlePlayer"), "SINGLE PLAYER");
});

for (const config of [
  { id: "es-ES", name: "Spanish (Spain)", locales: ["es", "es-ES", "es_ES"], singlePlayer: "UN JUGADOR",
    hp: "PV", atk: "ATQ", mr: "RM", sp: "Puntos de habilidad (PH)", incitement: "Orden: Incitación", support: "Orden: Apoyo", exportSave: "Exportar partida de Charset", shared: [] },
  { id: "pt-BR", name: "Portuguese (Brazil)", locales: ["pt", "pt-BR", "pt_BR"], singlePlayer: "UM JOGADOR",
    hp: "PV", atk: "ATQ", mr: "RM", sp: "Pontos de habilidade (PH)", incitement: "Comando: Incitação", support: "Comando: Suporte", exportSave: "Exportar salvamento do Charset",
    shared: ["desktop.ok", "menu.replays", "button.menu", "button.superDebugDamage", "settings.audioUi", "difficulty.9", "connection.idle"] },
  { id: "de", name: "German", locales: ["de", "de-DE", "de_AT", "de-CH"], singlePlayer: "EINZELSPIELER",
    hp: "LP", atk: "ANG", mr: "MR", sp: "Fähigkeitspunkte (FP)", incitement: "Befehl: Aufwiegelung", support: "Befehl: Unterstützung", exportSave: "Charset-Spielstand exportieren",
    shared: ["desktop.ok", "encyclopedia.formation", "enemies.mr", "towers.imitation", "towers.absorption", "coop.host", "button.start", "button.debug", "button.superDebugDamage", "settings.audio", "settings.audioPreview", "control.pause", "label.mr", "encyclopedia.details", "difficulty.9", "overlay.cardDetails", "connection.idle"] },
  { id: "ko", name: "Korean", locales: ["ko", "ko-KR", "ko_KR"], singlePlayer: "싱글 플레이",
    hp: "체력", atk: "공격력", mr: "마저", sp: "스킬 포인트 (SP)", incitement: "명령: 선동", support: "명령: 지원", exportSave: "Charset 저장 내보내기", shared: [] },
  { id: "fr", name: "French", locales: ["fr", "fr-FR", "fr_CA", "fr-BE"], singlePlayer: "SOLO",
    hp: "PV", atk: "ATQ", mr: "RM", sp: "Points de compétence (PC)", incitement: "Ordre : Incitation", support: "Ordre : Soutien", exportSave: "Exporter une sauvegarde Charset",
    shared: ["skill.boss.promotion.name", "skill.boss.charge.name", "skill.boss.impact.name", "skill.boss.suppression.name", "desktop.ok", "encyclopedia.production", "encyclopedia.progression", "encyclopedia.formation", "encyclopedia.description", "enemies.cycle", "enemies.condition", "skill.enemy.ascension.name", "mechanic.invincible.title", "towers.imitation", "towers.absorption", "tutorial.producer.title", "menu.replays", "button.menu", "button.superDebugDamage", "settings.audio", "settings.audioUi", "control.pause", "label.ko", "encyclopedia.exact", "difficulty.7", "difficulty.9"] },
  { id: "it", name: "Italian", locales: ["it", "it-IT", "it_IT", "it-CH"], singlePlayer: "GIOCATORE SINGOLO",
    hp: "PV", atk: "ATT", mr: "RM", sp: "Punti abilità (PA)", incitement: "Comando: Incitamento", support: "Comando: Supporto", exportSave: "Esporta salvataggio Charset",
    shared: ["desktop.ok", "coop.host", "button.menu", "button.debug", "button.superDebugDamage", "settings.audio", "control.slot", "label.ko"] }
]) test(`${config.name} keeps complete translations, terminology, values, locale detection and native dialogs`, () => {
  const catalog = dictionaries[config.id];
  const shared = new Set(["common.autoRecovery", "format.supplement", "format.listSeparator", "format.laneSeparator",
    "enemy.dollar", "enemy.dollar2", "enemy.dollar3", "enemy.rankedName", "towers.manual", "app.title",
    "menu.subtitle", "button.autoUpgrade", "label.base", "difficulty.3", "credits.inspirationBody", ...config.shared]);
  const numbers = value => (value.replace(/\{\w+\}/g, "").match(/\d+(?:\.\d+)?/g) ?? []).sort();
  for (const [key, value] of Object.entries(catalog)) {
    if (!shared.has(key)) assert.notEqual(value, dictionaries.en[key], `Untranslated: ${key}`);
    if (key !== "menu.subtitle") assert.doesNotMatch(value, /\p{Script=Han}|\p{Script=Cyrillic}|\p{Script=Hiragana}|\p{Script=Katakana}/u, key);
    assert.deepEqual(numbers(value), numbers(dictionaries.en[key]), `Changed values: ${key}`);
  }
  setLanguage(config.id);
  assert.equal(t("menu.singlePlayer"), config.singlePlayer);
  assert.equal(t("label.hp"), config.hp); assert.equal(t("label.atk"), config.atk); assert.equal(t("label.mr"), config.mr);
  assert.equal(t("mechanic.sp.title"), config.sp);
  assert.equal(t("skill.enemy.incitement.name"), config.incitement);
  assert.equal(t("skill.enemy.support.name"), config.support);
  assert.match(t("coop.room", { code: "{count}", count: 2, max: 4 }), /\{count\}/);
  const before = JSON.stringify(allCardDefinitions);
  for (const card of allCardDefinitions) {
    assert.deepEqual(cardSummary(card).match(/\d+(?:\.\d+)?/g), card.stats.match(/\d+(?:\.\d+)?/g), card.id);
  }
  assert.equal(JSON.stringify(allCardDefinitions), before);
  const { languageForLocale } = load("src/localization/languages.ts");
  const { createDesktopLocale } = createRequire(import.meta.url)("../electron/locale.cjs");
  for (const locale of config.locales) {
    assert.equal(languageForLocale(locale), config.id);
    assert.equal(createDesktopLocale(locale).text("exportSave"), config.exportSave);
  }
  setLanguage("en");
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
