import { t } from "./i18n";
import type { EncyclopediaEntry } from "./encyclopedia";
import { wordDefinitions, type WordDefinition } from "./data/words";
import { wordMechanicLinks } from "./data/encyclopediaMechanics";
import type { MessageKey } from "./i18n";
import { isCardUnlocked } from "./progress";
import type { CardId } from "./types";

export function isWordDiscovered(word: string, unlocked: (id: CardId) => boolean = isCardUnlocked) {
  return [...word].every(letter => unlocked(letter.toUpperCase() as CardId) || unlocked(letter.toLowerCase() as CardId));
}

function wordEffectDescription(definition: WordDefinition) {
  const descriptions: string[] = [];
  const percent = (ratio: number) => Math.round(ratio * 10000) / 100;
  if (definition.spRecoveryBonus !== undefined) descriptions.push(t("word.CAST.description", { spRecoveryBonus: percent(definition.spRecoveryBonus) }));
  if (definition.overhealTransfer) descriptions.push(t("word.LINK.description"));
  if (definition.physicalReduction) descriptions.push(t("word.WALL.description", { value: percent(definition.maxHpBonus ?? 0), idle: percent(definition.physicalReduction.idle), blocking: percent(definition.physicalReduction.blocking) }));
  const lengthBonus = definition.formationLengthBonus;
  if (lengthBonus) descriptions.push(t("word.Words.description", { perLetter: percent(lengthBonus.perLetter), cap: percent(lengthBonus.cap) }));
  const burn = definition.burningOnHit;
  if (burn) descriptions.push(t("word.FIRE.description", { ratio: percent(burn.ratio), value: burn.duration / 1000, value2: Math.ceil(burn.duration / 1000) }));
  if (definition.chainOnHit !== undefined) descriptions.push(t("word.CHAIN.description", { chainOnHit: percent(definition.chainOnHit) }));
  if (definition.cardCooldownBonus !== undefined) descriptions.push(t("word.Charset.description", { cardCooldownBonus: percent(definition.cardCooldownBonus) }));
  if (definition.stasisOnHit !== undefined) descriptions.push(t("word.ICE.description", { value: definition.stasisOnHit / 1000 }));
  if (definition.healingReceivedBonus !== undefined) descriptions.push(t("word.CARE.description", { healingReceivedBonus: percent(definition.healingReceivedBonus) }));
  const stats: Array<[MessageKey, number | undefined]> = [
    ["wordStat.attack", definition.attackBonus], ["wordStat.armor", definition.armorBonus],
    ["wordStat.magicResistance", definition.magicResistanceBonus]
  ];
  const bonuses = stats.flatMap(([key, bonus]) => bonus === undefined ? [] :
    [`${t(key)} ${bonus >= 0 ? "+" : ""}${percent(bonus)}%`]);
  if (bonuses.length) descriptions.push(t("word.lineStatBonuses", { value: bonuses.join(t("format.listSeparator")) }));
  return descriptions.join("\n\n");
}

export function wordEncyclopediaEntries(): EncyclopediaEntry[] {
  return [...wordDefinitions].sort((a, b) => a.word < b.word ? -1 : a.word > b.word ? 1 : 0).map(definition => ({
    id: `word:${definition.word}`, word: definition.word, title: definition.word,
    relatedMechanics: wordMechanicLinks[definition.word] ?? [],
    lines: [t("words.consecutiveLettersRowColumnDiagonal"),
      definition.caseSensitive ? (t("words.caseSensitive")) : (t("words.caseInsensitive")),
      definition.maxActive === undefined ? (t("words.multipleFormationsCanBeActiveEachTower"))
        : (t("word.uniqueActivationDescription", { maxActive: definition.maxActive }))],
    description: wordEffectDescription(definition) +
      (t("word.activationDescription"))
  }));
}
