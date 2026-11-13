import type { CardId } from "../types";
import { deploymentCardId } from "./cardIdentity";
import { LEVEL_GROWTH_FIRST_BAND, LEVEL_GROWTH_SECOND_BAND, LEVEL_GROWTH_BAND_FACTOR } from "./levelGrowth";

const VOLLEY_UPGRADEABLE_CARDS = new Set<CardId>([
  "A",
  "a",
  "C",
  "E",
  "e",
  "g",
  "M",
  "W",
  "H",
  "P",
  "p",
  "I",
  "J",
  "K",
  "Z"
]);
const MAX_HP_UPGRADEABLE_CARDS = new Set<CardId>(["()", "[]", "B", "D", "O", "o", "R", "h", "L", "j", "N", "q", "n", "T", "u", "&"]);
const ATTACK_MULTIPLIER_UPGRADEABLE_CARDS = new Set<CardId>(["y", "d", "z", "x", "Q", "k", "S", "V", "v", "l", "G"]);
export const UPGRADE_SCALE = 0.8;

export function effectiveUpgradeCountForLevel(level: number) {
  let remainingLevels = Math.max(0, Math.floor(level) - 1);
  let effectiveUpgrades = 0;
  let levelsPerUpgrade = 1;
  let levelsInBand = LEVEL_GROWTH_FIRST_BAND;
  let nextBandSize = LEVEL_GROWTH_SECOND_BAND;

  while (remainingLevels > 0) {
    const consumed = Math.min(remainingLevels, levelsInBand);
    effectiveUpgrades += Math.floor(consumed / levelsPerUpgrade);
    remainingLevels -= consumed;

    if (consumed < levelsInBand) {
      break;
    }

    levelsPerUpgrade *= 2;
    levelsInBand = nextBandSize;
    nextBandSize *= LEVEL_GROWTH_BAND_FACTOR;
  }

  return effectiveUpgrades;
}

export function effectiveLevelForLevel(level: number) {
  return 1 + effectiveUpgradeCountForLevel(level);
}

export function effectiveUpgradeDelta(previousLevel: number, nextLevel: number) {
  return effectiveUpgradeCountForLevel(nextLevel) - effectiveUpgradeCountForLevel(previousLevel);
}

export function isVolleyUpgradeable(type: CardId) {
  return VOLLEY_UPGRADEABLE_CARDS.has(type);
}

export function isMaxHpUpgradeable(type: CardId) {
  return MAX_HP_UPGRADEABLE_CARDS.has(type);
}

export function upgradedAttackMultiplier(type: CardId, baseMultiplier: number, level: number) {
  return ATTACK_MULTIPLIER_UPGRADEABLE_CARDS.has(deploymentCardId(type))
    ? baseMultiplier * (1 + effectiveUpgradeCountForLevel(level) * UPGRADE_SCALE)
    : baseMultiplier;
}

export function volleyShotCount(type: CardId, level: number) {
  return isVolleyUpgradeable(type) ? effectiveLevelForLevel(level) : 1;
}

export function volleyInterval(attackInterval: number, shots: number) {
  if (shots <= 1) {
    return 0;
  }

  const totalVolleyTime = attackInterval / 5;
  return totalVolleyTime / (shots - 1);
}

export function scaledByEffectiveUpgrades(baseValue: number, level: number) {
  return Math.round(baseValue * (1 + effectiveUpgradeCountForLevel(level) * UPGRADE_SCALE));
}

export function maxHpGainForEffectiveUpgrades(baseMaxHp: number, gainedEffectiveUpgrades: number) {
  return baseMaxHp * UPGRADE_SCALE * gainedEffectiveUpgrades;
}
