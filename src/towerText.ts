import { CELL_WIDTH } from "./config";
import { t, EFFECT_SYMBOLS, type MessageKey } from "./i18n";
import { getCardDefinition } from "./registry/cardDefinitions";
import { FIRE_RING_CONFIG, towerSkillData } from "./data/towerAbilities";
import { statusEffectDefinitions } from "./data/statusEffects";
import { attackIntervalMs } from "./game/attackSpeed";
import { HOMING_GROUND_DAMAGE_MULTIPLIER, getProjectilePattern } from "./game/cardAttackConfigs";
import { PROJECTILE_BANK_CAPACITY } from "./game/projectileBank";
import { HEALING_RATE, PIPELINE_RATE, PIPELINE_HEALING_DAMAGE_COST } from "./game/pipelineRules";
import { INTERCEPTION_DAMAGE_COST, INTERCEPTION_INTERVAL, INTERCEPTION_RADIUS, SHIELD_DAMAGE_COST } from "./game/projectileCircuitRules";
import { ZEAL_ATTACK_SPEED_MULTIPLIER, UNYIELDING_PERCENT_PER_LEVEL } from "./game/towerAuras";
import { GATHERING_TRANSFER_INTERVAL } from "./game/gatheringRules";
import { TRUE_DAMAGE_DURATION_PER_LEVEL } from "./game/towerAttachmentRules";
import { towerExtractionRate } from "./game/towerExtraction";
import { ENEMY_STORAGE_DURATION } from "./game/towerStorageRules";
import { UPGRADE_SCALE, upgradedAttackMultiplier, maxHpGainForEffectiveUpgrades } from "./game/upgrades";
import type { CardId } from "./types";

export const textNumber = (value: number) => Number(value.toFixed(4));
export const textSeconds = (ms: number) => textNumber(ms / 1000);
const percent = (ratio: number) => textNumber(ratio * 100);

const aliases: Record<string, CardId> = {
  caret: "^", slash: "/", asterisk: "*", question: "?", exclamation: "!", minus: "-",
  plus: "+", ampersand: "&", equals: "=", at: "@", hash: "#", tilde: "~"
};
const detailSources: Partial<Record<MessageKey, CardId>> = {
  "towers.piercesThroughTheFirstMagicResistantEnemy": "z",
  "towers.storesUpToTwoChargesEachClick": "w",
  "towers.every5SpStoresOneChargeUp": "y"
};

// Presentation-only bindings: read live definitions rather than copying balance values into translations.
export function towerTextValues(key: MessageKey): Record<string, string | number> {
  const values: Record<string, string | number> = {
    chars: EFFECT_SYMBOLS.chars, upgradePercent: percent(UPGRADE_SCALE),
    bankCapacity: PROJECTILE_BANK_CAPACITY, doubleCapacity: PROJECTILE_BANK_CAPACITY * 2,
    flowRate: PIPELINE_RATE, healingRate: HEALING_RATE, healingCost: PIPELINE_HEALING_DAMAGE_COST,
    shieldCost: SHIELD_DAMAGE_COST, interceptCost: INTERCEPTION_DAMAGE_COST,
    interceptSeconds: textSeconds(INTERCEPTION_INTERVAL), interceptRadius: INTERCEPTION_RADIUS,
    groundPenalty: percent(1 - HOMING_GROUND_DAMAGE_MULTIPLIER),
    sunderPercent: percent(1 - (statusEffectDefinitions.sunder.armor ?? 1)),
    stasisSlow: percent(1 - statusEffectDefinitions.stasis.speed),
    zealPercent: percent(ZEAL_ATTACK_SPEED_MULTIPLIER - 1), unyieldingPercent: UNYIELDING_PERCENT_PER_LEVEL,
    trueDamageSeconds: textSeconds(TRUE_DAMAGE_DURATION_PER_LEVEL),
    transferSeconds: textSeconds(GATHERING_TRANSFER_INTERVAL), storageSeconds: textSeconds(ENEMY_STORAGE_DURATION),
    extractPercent: percent(towerExtractionRate(1)), extractIncrement: percent(towerExtractionRate(2) - towerExtractionRate(1)),
    extract2: percent(towerExtractionRate(2)), extract3: percent(towerExtractionRate(3)), extract4: percent(towerExtractionRate(4)),
    burnSeconds: textSeconds(FIRE_RING_CONFIG.burnDuration), hitSeconds: textSeconds(FIRE_RING_CONFIG.hitInterval),
    phaseSeconds: textSeconds(FIRE_RING_CONFIG.phaseDuration), ringRadius: FIRE_RING_CONFIG.radius
  };
  const name = /^tower\.([^.]+)\./.exec(key)?.[1];
  const id = detailSources[key] ?? (name && name !== "default" && name !== "shell" ? aliases[name] ?? name as CardId : undefined);
  if (!id) return values;
  const card = getCardDefinition(id), skill = towerSkillData(id);
  Object.assign(values, {
    attack: card.attackPower, damage: textNumber(card.attackPower * (card.attackMultiplier ?? 1)),
    attackPercent: percent(card.attackMultiplier ?? 1),
    retaliation: textNumber(card.attackPower * (card.reflectAttackMultiplier ?? 0)),
    intervalSeconds: textSeconds(attackIntervalMs(card.attackSpeed ?? 60)),
    cooldownSeconds: textSeconds(card.cooldown), produceAmount: card.produceAmount ?? 0,
    productionOnHit: card.hitProduceAmount ?? 0, slashProduction: card.attackProduceAmount ?? 0,
    selfDamage: card.selfDamage ?? 0, shiftCells: card.shiftCells ?? 0,
    splashRadius: textNumber((card.splashRadius ?? 0) / CELL_WIDTH),
    triggerRadius: textNumber((card.triggerRangeX ?? 0) / CELL_WIDTH),
    triggerSeconds: textSeconds(card.triggerDebuffDuration ?? 0), armSeconds: textSeconds(card.armTime ?? 0),
    debuffSeconds: textSeconds(card.projectileDebuffDuration ?? 0), spDrain: card.skillDrainOnHit ?? 0,
    upgradeHpGain: textNumber(maxHpGainForEffectiveUpgrades(card.maxHp, 1)),
    nextAttackPercent: percent(upgradedAttackMultiplier(id, card.attackMultiplier ?? 1, 2)),
    thirdAttackPercent: percent(upgradedAttackMultiplier(id, card.attackMultiplier ?? 1, 3))
  });
  if (id === "E") values.spreadDegrees = Math.max(...(getProjectilePattern(id)?.shots.map(shot => Math.abs(shot.angleDegrees)) ?? [0]));
  if (skill) Object.assign(values, {
    initialSp: skill.initialSp, maxSp: skill.maxSp, spCost: skill.cost, regen: skill.regen,
    durationSeconds: textSeconds(skill.duration), maxCharges: skill.maxCharges ?? 1,
    regenPerLevel: skill.regenPerLevel ?? 0
  });
  return values;
}

export function towerText(key: MessageKey, params: Record<string, string | number> = {}) {
  return t(key, { ...towerTextValues(key), ...params });
}
