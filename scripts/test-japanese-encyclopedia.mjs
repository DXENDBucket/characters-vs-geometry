import assert from "node:assert/strict";
import { createTypeScriptLoader } from "./helpers/load-typescript.mjs";
const load = createTypeScriptLoader({ phaser: { default: {} }, "src/render/unitShapes.ts": {} }, {
  window: { localStorage: { getItem: () => "ja", setItem() {} } }
});
const e = load("src/encyclopedia.ts");
const { towerDetailSections } = load("src/encyclopediaDetails.ts");
const { enemyDetailSections } = load("src/enemyEncyclopediaDetails.ts");
const { bossDetailSections, bossPreviewLimit } = load("src/bossEncyclopediaDetails.ts");
const { enemyKindAtRank, enemyFamily } = load("src/registry/enemies.ts");
const words = load("src/wordEncyclopedia.ts").wordEncyclopediaEntries();
const leaked = new Set();
const check = text => {
  const prose = text.replace(/\b(?:ASCII|DEL|NUL|SP|ATK|CHARSET|Charset|Words|FIRE|CHAIN|ICE|CARE|CAST|LINK|WALL|RISK|AXE|Shift|Ctrl|III|VII|VIII|XIII|XVIII|XXIII|XXVIII|XXXIII|XXXVIII|XLIII|XLVIII|LIII|LVIII|LXIII|LXVIII|LXXIII|LXXVIII|LXXXIII|LXXXVIII|XCIII|XCVIII)\b/g, "");
  if (/[A-Za-z]{3,}/.test(prose)) leaked.add(text);
};
const sections = values => {
  for (const s of values) {
    check(s.title); check(s.tag); if (s.description) check(s.description);
    for (const f of s.fields) { check(f.label); check(f.value); }
    for (const r of s.ranges ?? []) { check(r.caption); check(r.labelText); }
  }
};
for (const entry of [...e.towerEncyclopediaEntries(), ...e.enemyEncyclopediaEntries(), ...e.mechanicEncyclopediaEntries(), ...words]) {
  check(entry.title); entry.lines.forEach(check); check(entry.description);
  if (entry.card) {
    check(e.towerUpgradeText(entry.card.id));
    for (const level of [1, 2, 30]) sections(towerDetailSections(entry.card, level, entry.description));
  }
  if (entry.enemyKind) for (const rank of [1, 2, 3, 99]) sections(enemyDetailSections(enemyKindAtRank(enemyFamily(entry.enemyKind), rank), entry.description));
  if (entry.icon) for (let rank = 1; rank <= Math.min(4, bossPreviewLimit(entry.icon)); rank++) sections(bossDetailSections(entry.icon, rank));
}
assert.deepEqual([...leaked], [], "Japanese encyclopedia must not fall back to English prose");
console.log("Japanese tower, enemy, Boss, word and mechanic prose coverage passed");
