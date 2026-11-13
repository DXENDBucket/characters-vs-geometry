import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createTypeScriptLoader } from "./helpers/load-typescript.mjs";

const storage = new Map();
const load = createTypeScriptLoader({ phaser: { default: {} }, "src/render/unitShapes.ts": {} }, {
  window: { localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) } }
});
const { towerText, towerTextValues } = load("src/towerText.ts");
const { setLanguage } = load("src/i18n.ts");
const { getCardDefinition, allCardDefinitions } = load("src/registry/cardDefinitions.ts");
const { TOWER_SKILLS, FIRE_RING_CONFIG } = load("src/data/towerAbilities.ts");
const { towerEncyclopediaEntry, towerUpgradeText } = load("src/encyclopedia.ts");
const { towerDetailSections } = load("src/encyclopediaDetails.ts");
const { LANGUAGES } = load("src/localization/languages.ts");
const { messageCatalogs } = load("src/localization/catalogs.ts");
const params = text => [...new Set([...text.matchAll(/\{(\w+)\}/g)].map(m => m[1]))];
const noPlaceholder = text => assert.doesNotMatch(text, /\{\w+\}/, text);
const rendered = id => {
  const entry = towerEncyclopediaEntry(id);
  return [entry.description, towerUpgradeText(id),
    ...towerDetailSections(getCardDefinition(id), 1, entry.description).flatMap(section => [
      section.description ?? "", ...section.fields.map(field => field.value)
    ])].join("\n");
};

test("tower prose parameters are bound in every language, including inherited Traditional Chinese", () => {
  const before = JSON.stringify(allCardDefinitions);
  for (const { id: language } of LANGUAGES) {
    setLanguage(language);
    const catalog = messageCatalogs[language];
    for (const [key, text] of Object.entries(catalog)) {
      if (!key.startsWith("tower.") && !key.startsWith("towers.")) continue;
      const values = towerTextValues(key);
      const supplied = { ...values, value: 1, value2: 2, level: 3, CELL_WIDTH: 4,
        SPELL_MORTAR_SHOT_INTERVAL: "0.5s", selfDamage: 400, zeal: 35, unyielding: 15 };
      for (const param of params(text)) assert(param in supplied, `${language}: ${key} needs ${param}`);
      noPlaceholder(towerText(key, supplied));
    }
    for (const card of allCardDefinitions) noPlaceholder(rendered(card.id));
  }
  assert.equal(JSON.stringify(allCardDefinitions), before, "copy rendering cannot mutate combat definitions");
});

test("damage, healing, retaliation, production and SP drain prose reads the actual card definition", () => {
  const cases = [
    ["z", "damage", 731], ["e", "damage", 731], ["B", "retaliation", 731],
    ["X", "produceAmount", 731], ["Y", "productionOnHit", 731], ["Z", "slashProduction", 731],
    ["j", "selfDamage", 731], ["z", "spDrain", 731]
  ];
  for (const [id, param, expected] of cases) {
    const card = getCardDefinition(id), original = { ...card };
    try {
      if (param === "damage") { card.attackPower = expected; card.attackMultiplier = 1; }
      if (param === "retaliation") { card.attackPower = expected; card.reflectAttackMultiplier = 1; }
      if (param === "produceAmount") card.produceAmount = expected;
      if (param === "productionOnHit") card.hitProduceAmount = expected;
      if (param === "slashProduction") card.attackProduceAmount = expected;
      if (param === "selfDamage") card.selfDamage = expected;
      if (param === "spDrain") card.skillDrainOnHit = expected;
      assert.equal(towerTextValues(`tower.${id}.description`)[param], expected);
      for (const { id: language } of LANGUAGES) {
        setLanguage(language);
        assert.match(towerEncyclopediaEntry(id).description, /731/, `${language} ${id}`);
      }
    } finally {
      for (const key of Object.keys(card)) delete card[key];
      Object.assign(card, original);
    }
  }
});

test("SP cap, cost, initial charge, regeneration and duration remain distinct when balance changes", () => {
  for (const id of ["w", "o", "j", "#"]) {
    const skill = TOWER_SKILLS[id], original = { ...skill };
    try {
      Object.assign(skill, { initialSp: 17, maxSp: 31, cost: 23, regen: 2.7, duration: 12_500 });
      const key = id === "#" ? "tower.hash.description" : `tower.${id}.description`;
      const values = towerTextValues(key);
      assert.equal(values.initialSp, 17); assert.equal(values.maxSp, 31); assert.equal(values.spCost, 23);
      assert.equal(values.regen, 2.7); assert.equal(values.durationSeconds, 12.5);
      for (const { id: language } of LANGUAGES) {
        setLanguage(language);
        const text = towerText(key);
        for (const value of ["17", "31", "23", "2.7", "12.5"]) assert(text.includes(value), `${language}: ${key}: ${value}`);
        noPlaceholder(rendered(id));
      }
    } finally { Object.assign(skill, original); }
  }
});

test("fire ring prose and structured fields share timing, charge count and scaled attack multipliers", () => {
  const card = getCardDefinition("y"), before = card.attackMultiplier;
  try {
    card.attackMultiplier = 0.4;
    const values = towerTextValues("tower.y.upgrade");
    assert.equal(values.attackPercent, 40); assert.equal(values.nextAttackPercent, 72); assert.equal(values.thirdAttackPercent, 104);
    assert.equal(values.burnSeconds, FIRE_RING_CONFIG.burnDuration / 1000);
    assert.equal(values.hitSeconds, FIRE_RING_CONFIG.hitInterval / 1000);
    assert.equal(values.phaseSeconds, FIRE_RING_CONFIG.phaseDuration / 1000);
    assert.equal(values.maxCharges, TOWER_SKILLS.y.maxCharges);
    for (const { id: language } of LANGUAGES) {
      setLanguage(language);
      const text = towerUpgradeText("y");
      for (const value of ["40", "72", "104"]) assert(text.includes(value), `${language}: ${text}`);
      const fields = towerDetailSections(card, 1, towerEncyclopediaEntry("y").description).flatMap(section => section.fields);
      assert(fields.some(field => field.value === `${FIRE_RING_CONFIG.burnDuration / 1000}s`));
      noPlaceholder(rendered("y"));
    }
  } finally { card.attackMultiplier = before; }
});

test("pipeline and upgrade bindings come from the same rules as combat", () => {
  const values = towerTextValues("tower.u.upgrade");
  const { PROJECTILE_BANK_CAPACITY } = load("src/game/projectileBank.ts");
  const { PIPELINE_RATE, HEALING_RATE, PIPELINE_HEALING_DAMAGE_COST } = load("src/game/pipelineRules.ts");
  const { SHIELD_DAMAGE_COST, INTERCEPTION_DAMAGE_COST } = load("src/game/projectileCircuitRules.ts");
  const { UPGRADE_SCALE } = load("src/game/upgrades.ts");
  assert.equal(values.bankCapacity, PROJECTILE_BANK_CAPACITY); assert.equal(values.flowRate, PIPELINE_RATE);
  assert.equal(values.healingRate, HEALING_RATE); assert.equal(values.healingCost, PIPELINE_HEALING_DAMAGE_COST);
  assert.equal(values.shieldCost, SHIELD_DAMAGE_COST); assert.equal(values.interceptCost, INTERCEPTION_DAMAGE_COST);
  assert.equal(values.upgradePercent, UPGRADE_SCALE * 100);
  assert.equal(values.upgradeHpGain, getCardDefinition("u").maxHp * UPGRADE_SCALE);
  const { towerExtractionRate } = load("src/game/towerExtraction.ts");
  for (let level = 1; level <= 4; level++) assert.equal(values[level === 1 ? "extractPercent" : `extract${level}`], towerExtractionRate(level) * 100);
});

test("new tower-template parameters cannot silently bypass the binding check", () => {
  const catalog = JSON.parse(readFileSync("src/localization/catalogs/en/towers.json", "utf8"));
  for (const [key, text] of Object.entries(catalog)) {
    if (!key.startsWith("tower.")) continue;
    const values = towerTextValues(key);
    for (const param of params(text)) assert(param in values, `${key}: missing live value ${param}`);
  }
});
