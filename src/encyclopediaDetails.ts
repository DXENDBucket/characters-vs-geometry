import { towerText, textSeconds } from "./towerText";
import { t } from "./i18n";
import type { CardDefinition } from "./types";
import type { MessageKey } from "./i18n";
import {
  CELL_WIDTH, GUARDIAN_TOWER_HEAL_RATIO, SPELL_MORTAR_SHOT_COUNT, SPELL_MORTAR_SHOT_INTERVAL
} from "./config";
import { attackIntervalMs } from "./game/attackSpeed";
import { getProjectilePattern } from "./game/cardAttackConfigs";
import { towerRanges } from "./data/towerRanges";
import { detailRange, type DetailRange } from "./encyclopediaRanges";
import { detailAttackSpeed, detailSupplement, skillChargeFields, sortDetailSections, type DetailField, type DetailSection } from "./encyclopediaSections";
export type { DetailField, DetailSection } from "./encyclopediaSections";
import { isMaxHpUpgradeable, scaledByEffectiveUpgrades, upgradedAttackMultiplier, volleyShotCount, effectiveLevelForLevel } from "./game/upgrades";
import { volleyHitsAt, volleyTimingCount } from "./game/volley";
import { FIRE_RING_CONFIG, towerSkillData } from "./data/towerAbilities";
import { PROJECTILE_BANK_CAPACITY } from "./game/projectileBank";
import { HOMING_GROUND_DAMAGE_MULTIPLIER } from "./game/cardAttackConfigs";
import { towerSkillCharge } from "./game/towerSkillRules";
import { UNYIELDING_PERCENT_PER_LEVEL, ZEAL_ATTACK_SPEED_MULTIPLIER } from "./game/towerAuras";

const n = (value: number) => Number.isInteger(value) ? `${value}` : `${Number(value.toFixed(2))}`;
const field = (key: MessageKey, value: string): DetailField => ({ label: t(key), value });
const seconds = (ms: number) => `${n(ms / 1000)}s`;

export function towerPreviewStats(card: CardDefinition, level: number) {
  return {
    maxHp: isMaxHpUpgradeable(card.id) ? scaledByEffectiveUpgrades(card.maxHp, level) : card.maxHp,
    attackPower: card.attackPower,
    attackMultiplier: upgradedAttackMultiplier(card.id, card.attackMultiplier ?? 1, level),
    armor: card.armor ?? 0, magicResistance: card.magicResistance ?? 0, attackSpeed: card.attackSpeed
  };
}

export function towerDetailRange(card: CardDefinition): DetailRange | undefined {
  const ranges = towerRanges(card);
  const primary = ranges.aura ?? ranges.attack ?? ranges.skill ?? ranges.passive;
  return primary && detailRange(primary);
}

export function towerDetailSections(card: CardDefinition, level: number, description: string): DetailSection[] {
  const id = card.id, stats = towerPreviewStats(card, level);
  const damage = stats.attackPower * stats.attackMultiplier;
  const damageType = card.damageType === "physical" ? t("towers.physical") : card.damageType === "true" ? t("towers.true") : t("towers.magic");
  const damageValue = detailSupplement(`${n(damage)} ${damageType}`, `${n(stats.attackMultiplier * 100)}% ${t("label.atk")}`);
  const ranges = towerRanges(card);
  const regular: DetailSection = { title: t("towers.regularAttack"), tag: t("towers.automatic"), tone: "attack", fields: [] };
  const sections: DetailSection[] = [regular];
  const skill = towerSkillData(id);
  const trigger = ["F", "f", "i", "l", "r", "G"].includes(id);
  if (card.attackSpeed !== undefined) {
    const healing = card.category === "healing", production = id === "X", utility = ["L", "N", "n", "q", "T", "s"].includes(id);
    const hits = volleyShotCount(id, level), timings = volleyTimingCount(hits);
    const pattern = getProjectilePattern(id);
    const bullets = id === "x" ? 4 : pattern?.shots.length ?? 1;
    regular.title = healing ? t("towers.regularActionHealing") : production ? t("towers.regularActionProduction")
      : utility ? t("towers.regularAction") : regular.title;
    let targeting = t("towers.requiresAnAttackableTargetInRange");
    if (id === "V") targeting = t("towers.rangedFirstHighestFinalAtkNearest");
    if (id === "x") targeting = t("towers.nearestAttackableFlyingTargetFirstOtherwiseNearest");
    if (healing) targeting = ["e", "g"].includes(id) ? t("towers.allInjuredFriendlyTowersIncludingSelf") : t("towers.injuredFriendlyTowersWithLowestHpRatio");
    if (production || id === "T") targeting = t("towers.noTargetRequired");
    if (id === "s") targeting = t("towers.nearestDeployableEmptyCellAhead");
    if (id === "N" || id === "q") targeting = t("towers.enemiesBlockedByThisTower");
    let effect = healing ? detailSupplement(`${n(damage)} ${t("label.hp")}`, `${n(stats.attackMultiplier * 100)}% ${t("label.atk")}`) : damageValue;
    if (production) effect = `${scaledByEffectiveUpgrades(card.produceAmount ?? 0, level)} ` + t("towers.characters");
    if (utility) effect = id === "s" ? t("towers.createLevel0A", { level: level }) : id === "T" ? t("towers.0TrueSelfDamage", { selfDamage: card.selfDamage ?? 0 }) : t("towers.displacementStorageNoAttackDamage");
    let hitMode = card.splashRadius ? t("towers.0CellRadiusDistanceFalloff", { CELL_WIDTH: n(card.splashRadius / CELL_WIDTH) }) : t("towers.singleTarget");
    if (id === "d" || id === "z") hitMode = t("towers.piercesStopsAfterFirstMagicResistantEnemy");
    if (id === "k") hitMode = t("towers.allTargetsInArea");
    if (id === "V") hitMode = t("towers.predictedLanding12sFlightCanMiss");
    if (id === "x") hitMode = t("towers.homingRetargetsOnlyIfTargetDisappears");
    if (healing) hitMode = ["e", "g"].includes(id) ? t("towers.allTargetsInArea") : `${card.healTargets ?? 1} ` + t("towers.targets");
    regular.ranges = ranges.attack ? [detailRange(ranges.attack)] : [];
    if (ranges.impact) regular.ranges.push(detailRange(ranges.impact, t("towers.impactArea")));
    regular.fields = [field("towers.targeting", targeting),
      field("towers.attackSpeed", detailAttackSpeed(card.attackSpeed, attackIntervalMs(card.attackSpeed))),
      field("towers.perHit", effect),
      field("towers.volleyHits", utility || production ? t("towers.oncePerCycle")
        : detailSupplement(`${timings} ` + t("towers.shotsPerVolley") + ` × ${bullets} ` + (healing ? t("towers.healsPerShot") : t("towers.projectilesPerShot")), t("towers.hitsPerShot") + Array.from({ length: timings }, (_, i) => volleyHitsAt(hits, i)).join("/"))),
      field("towers.resolution", utility || production ? "/" : hitMode)];
    regular.description = description;
    if (id === "e" || id === "g") regular.description = t("towers.eachPulseHealsAllInjuredTowersIn");
    if (id === "z") regular.description = towerText("towers.piercesThroughTheFirstMagicResistantEnemy");
    if (id === "T") regular.description = t("towers.onRemovalForAnyReasonClearsAll");
    if (id === "x") regular.fields.push(field("towers.groundModifier", towerText("towers.35VsNonFlyingTargets0Per", { value: n(damage * HOMING_GROUND_DAMAGE_MULTIPLIER) })));
    if (card.projectileDebuff) regular.fields.push(field("towers.onHitStatus", detailSupplement(card.projectileDebuff === "sunder" ? t("mechanic.sunder.title") : t("mechanic.stasis.title"), seconds(card.projectileDebuffDuration ?? 0))));
    if (card.skillDrainOnHit) regular.fields.push(field("towers.spDrain", `${card.skillDrainOnHit} / ` + t("towers.skillExcludingBosses")));
  } else {
    regular.tag = t("towers.none");
    regular.fields = [field("towers.regularAction", id === "@" || id === "?" ? t("towers.determinedByCopiedTower") : t("towers.noRegularAttack"))];
  }

  if (id === "?") sections.push({ title: t("towers.imitation"), tag: t("towers.loadoutChoice"), tone: "passive",
    fields: [field("towers.eligibleTargets", t("towers.unlockedRegularTowers")),
      field("towers.deploymentCost", t("towers.sameAsTarget")),
      field("towers.cardCooldown", t("towers.2xTargetCooldownIndependent")),
      field("towers.deployment", t("towers.immediateUsesTargetRules"))], description });

  if (id === "^") sections.push({ title: t("towers.levelAmplification"), tag: t("towers.trait"), tone: "passive",
    fields: [field("towers.levelMultiplier", `${effectiveLevelForLevel(level) + 1}x`),
      field("towers.targets2", t("towers.sameCellTowersCosting999")),
      field("towers.damageBlocking", t("towers.immuneNoBlocking"))], description });

  if (skill) {
    const name = t(skill.nameKey), automatic = skill.activation === "automatic";
    const fields = [...skillChargeFields(towerSkillCharge(skill, level)),
      field("towers.targetSelection", skill.requiresTarget ? t("towers.manualTargeting") : t("towers.noManualTargeting"))];
    if (skill.maxCharges) fields.push(field("towers.storedCharges", `${skill.maxCharges}`));
    if (id === "y") fields.push(field("towers.burnStrength", detailSupplement(`${n(damage)} / s`, `${n(stats.attackMultiplier * 100)}% ${t("label.atk")}`)),
      field("towers.burnDuration", `${textSeconds(FIRE_RING_CONFIG.burnDuration)}s`),
      field("towers.perBallTargetInterval", `${textSeconds(FIRE_RING_CONFIG.hitInterval)}s`));
    if (id === "S") fields.push(field("towers.perShell", damageValue), field("towers.volley", detailSupplement(`${SPELL_MORTAR_SHOT_COUNT}`, t("towers.interval0", { SPELL_MORTAR_SHOT_INTERVAL: seconds(SPELL_MORTAR_SHOT_INTERVAL) }))));
    if (id === "h") fields.push(field("towers.healingPerTarget", detailSupplement(`${Math.round(stats.maxHp * GUARDIAN_TOWER_HEAL_RATIO)} ${t("label.hp")}`, t("towers.0OfHSMaxHp", { value: GUARDIAN_TOWER_HEAL_RATIO * 100 }))));
    const effects: Partial<Record<typeof id, string>> = {
      w: t("towers.storesUpToTwoChargesEachClick"),
      "y": towerText("towers.every5SpStoresOneChargeUp"),
      o: t("towers.protectsFriendlyTowersInACentered5x5"),
      c: t("towers.otherCardSlotsCosting999RecoverAt"),
      h: t("towers.activatesWhenSelfOrATowerIn"),
      S: t("towers.aimAnywhereOnTheBattlefieldAndFire")
    };
    const skillRanges = ranges.skill ? [detailRange(ranges.skill)] : [];
    if (ranges.impact) skillRanges.push(detailRange(ranges.impact, t("towers.impactArea")));
    sections.push({ title: name, tag: detailSupplement(t("towers.spSkill"), automatic ? t("towers.automatic2") : t("towers.manual")), tone: "skill", fields, ranges: skillRanges, description: effects[id] ?? description });
  } else if (trigger) {
    sections.push({ title: t("towers.oneShotEffect"), tag: t("towers.consumedOnTrigger"), tone: "skill",
      ranges: ranges.skill ? [detailRange(ranges.skill)] : [],
      fields: [field("towers.trigger", id === "G" ? t("towers.contactAfter0Arming", { value: seconds(card.armTime ?? 0) }) : t("towers.clickOrBlockingContact")),
        field("towers.perHit2", damage > 0 ? damageValue : t("towers.noDamage")),
        field("towers.hitCount", `${id === "F" ? scaledByEffectiveUpgrades(card.triggerCount ?? 1, level) : card.triggerCount ?? 1}`),
        field("towers.statusDuration", card.triggerDebuffDuration ? seconds(id === "r" ? card.triggerDebuffDuration * level : scaledByEffectiveUpgrades(card.triggerDebuffDuration, level)) : "/")], description });
  } else if (["e", "g", "U", "T"].includes(id)) {
    const name = id === "e" ? t("mechanic.zeal.title") : id === "g" ? t("mechanic.unyielding.title") : id === "U" ? t("towers.levelAura") : t("towers.slowField");
    const zeal = Math.round((ZEAL_ATTACK_SPEED_MULTIPLIER - 1) * 100), unyielding = UNYIELDING_PERCENT_PER_LEVEL * level;
    const effect = id === "e" ? t("towers.0AttackSpeed", { zeal: zeal }) : id === "g" ? t("towers.negativeHpAllowance0OfTargetBase", { unyielding: unyielding })
      : id === "U" ? t("towers.0BonusLevels", { level: level }) : t("towers.movementSpeedBecomes16");
    sections.push({ title: name, tag: t("towers.persistentAura"), tone: "aura", ranges: ranges.aura ? [detailRange(ranges.aura)] : [], fields: [
      field("towers.recipients", id === "U" ? t("towers.otherTowersCosting999") : id === "T" ? t("towers.ordinaryUnitsAndProjectilesExcludingBosses") : t("towers.friendlyTowersIncludingSelf")),
      field("towers.effect", effect), field("towers.stacking", id === "U" ? t("towers.additive") : id === "g" ? t("towers.strongestOnly") : t("towers.doesNotStack"))] });
  } else if (id === "*" || id === "/") {
    const physical = id === "/";
    sections.push({ title: physical ? t("towers.physicalShield") : t("towers.magicShield"), tag: t("towers.pipelineOutputOnHit"), tone: "passive",
      ranges: ranges.passive ? [detailRange(ranges.passive)] : [], fields: [
        field("towers.recipients2", t("towers.friendlyTowersInRangeIncludingSelf")),
        field("towers.absorption", physical ? towerText("towers.3StoredDamage1PhysicalDamage") : towerText("towers.3StoredDamage1MagicDamage")),
        field("towers.resolution2", physical ? t("towers.afterTargetArmorNotMagicOrTrue") : t("towers.afterTargetMrNotPhysicalOrTrue")),
        field("towers.capacity", `${PROJECTILE_BANK_CAPACITY * level}`),
        field("towers.shortageOverlap", t("towers.partialAbsorptionOutletsContributeInOrder"))], description });
  } else if (card.attackSpeed === undefined) {
    sections.push({ title: t("towers.mechanicsPassives"), tag: t("towers.specialBehavior"), tone: "passive", fields: [], ranges: ranges.passive ? [detailRange(ranges.passive)] : [], description });
  }
  if (card.reflectAttackMultiplier) sections.push({ title: t("towers.meleeRetaliation"), tag: t("towers.onHitPassive"), tone: "passive",
    fields: [field("towers.trigger2", t("towers.hitByMeleeAttack")), field("towers.retaliation", detailSupplement(`${n(stats.attackPower * card.reflectAttackMultiplier)} ${damageType}`, `${n(card.reflectAttackMultiplier * 100)}% ${t("label.atk")}`))] });
  return sortDetailSections(sections);
}
