import { t } from "./i18n";
import type { MessageKey } from "./i18n";
import { CELL_HEIGHT, CELL_WIDTH } from "./config";
import { ARCHANGEL_ENTRY, ENEMY_AURAS, ENEMY_SKILLS, type EnemySkillId } from "./data/enemyAbilities";
import { enemyArchetypes } from "./data/enemyArchetypes";
import { INCITEMENT } from "./data/incitement";
import { CHEVRON_LEADER } from "./data/chevronLeader";
import { HEART_ATTACK_RADIUS, ENEMY_MORTAR_RANGE_X, ENEMY_MORTAR_RANGE_Y } from "./data/enemyCombatConfig";
import { getEnemyRegistration } from "./registry/enemies";
import { enemyAttackSpeed } from "./game/enemyCombatRules";
import { MINUS_ATTACK } from "./game/enemyHomingProjectiles";
import { enemySkillCharge } from "./game/enemySkillRules";
import { attackIntervalMs } from "./game/attackSpeed";
import { volleyHitsAt, volleyTimingCount } from "./game/volley";
import { PASSENGER_STAT_RATIO } from "./game/enemyContainers";
import { detailRange } from "./encyclopediaRanges";
import { detailField as f, detailNumber as n, detailSeconds as s, detailAttackSpeed, detailSupplement, skillChargeFields, sortDetailSections, type DetailSection } from "./encyclopediaSections";
import type { RangeDefinition } from "./rangeGeometry";
import type { EnemyKind } from "./types";

export const enemyContactRange: RangeDefinition = { shape: { kind: "cells", cells: [[0, 0]] }, labelKey: "enemies.contactBlockingTarget" };
export const enemyForwardRange: RangeDefinition = { shape: { kind: "lane", start: 0, direction: -1 }, labelKey: "enemies.facingDirectionOwnLaneToTheBoard" };
export const battlefieldRange: RangeDefinition = { shape: { kind: "global" } };
export const enemyMortarRange: RangeDefinition = { shape: { kind: "rectangle", halfWidth: ENEMY_MORTAR_RANGE_X / CELL_WIDTH, halfHeight: ENEMY_MORTAR_RANGE_Y / CELL_HEIGHT }, origin: "impact" };
const circle = (radius: number): RangeDefinition => ({ shape: { kind: "circle", radius: radius / CELL_WIDTH } });
const noRegularModes = new Set(["siegeRam", "mace", "blockedDetonator", "companion", "special"]);
const growthLabels: Record<string, MessageKey> = {
  hp: "growth.hp", armor: "growth.armor", magicResistance: "growth.magicResistance",
  speedMultiplier: "growth.speedMultiplier", weight: "growth.weight", healthLinkCapacity: "growth.healthLinkCapacity"
};

export function enemyPreviewAttackSpeed(kind: EnemyKind) {
  const { family, attackMode } = getEnemyRegistration(kind);
  if (family === "chevronLeader") return enemyAttackSpeed(kind);
  return noRegularModes.has(attackMode) || family === "slopeTriangle" ? undefined : enemyAttackSpeed(kind);
}

export function enemyDetailSections(kind: EnemyKind, description: string): DetailSection[] {
  const { definition: stats, family, rank, attackMode: mode, blockedDetonation, leader } = getEnemyRegistration(kind);
  const damageType = t(`towers.${stats.damageType}`);
  const attackMultiplier = family === "minus" ? MINUS_ATTACK.multiplier : 1;
  const damage = detailSupplement(`${n(stats.damage * attackMultiplier)} ${damageType}`, `${n(stats.attackMultiplier * attackMultiplier * 100)}% ${t("label.atk")}`);
  const speed = enemyPreviewAttackSpeed(kind);
  const ranged = ["ranged", "laser", "mortar"].includes(mode);
  const hits = ranged ? rank : 1, shots = volleyTimingCount(hits);
  const attack: DetailSection = { title: t("towers.regularAttack"), tag: t("towers.automatic"), tone: "attack", fields: [] };
  const sections: DetailSection[] = [attack];
  if (family === "chevronLeader") {
    attack.title = t("enemies.regularAttackIonCannon");
    attack.ranges = [detailRange(enemyForwardRange, t("enemies.firingDirection")),
      detailRange({ shape: { kind: "circle", radius: CHEVRON_LEADER.radiusCells }, origin: "impact" }, t("enemies.blastArea"))];
    attack.fields = [f("enemies.chargeTime", s(CHEVRON_LEADER.chargeMs)),
      f("enemies.centerDamage", detailSupplement(`${n(stats.damage * CHEVRON_LEADER.attackMultiplier)} ${damageType}`, `1000% ${t("label.atk")}`)),
      f("towers.resolution", t("enemies.straightShotAlongFacingExplodesAtThe")),
      f("enemies.trigger", t("enemies.noTargetRequiredFrozenAndHighFlight"))];
  } else if (speed === undefined) {
    attack.tag = t("towers.none");
    attack.fields = [f("towers.regularAttack", t("enemies.noneSeeTriggeredMechanicsBelow"))];
  } else {
    const range = family === "heart" ? circle(HEART_ATTACK_RADIUS) : mode === "mortar" || family === "minus" ? battlefieldRange : ranged ? enemyForwardRange : enemyContactRange;
    attack.ranges = [detailRange(range, t("enemies.attackRange"))];
    if (mode === "mortar") attack.ranges.push(detailRange(enemyMortarRange, t("enemies.impactArea")));
    let target = t("enemies.attacksItsBlocker");
    let resolution = t("enemies.singleTargetMelee");
    if (mode === "ranged" || mode === "laser") target = t("enemies.firesAlongMovementDirectionOnCooldownNo");
    if (mode === "ranged") resolution = t("enemies.projectileHitAgainstTheFirstTower");
    if (mode === "laser") resolution = t("enemies.instantPiercingBeamStopsAfterTheFirst");
    if (mode === "mortar") {
      target = family === "pentagon" ? t("enemies.ownBlockerFirstOtherwiseTheMostRecently")
        : t("enemies.ownBlockerFirstThenMostEnemiesBlocked");
      resolution = t("enemies.reacquiresEachShellRectangularImpactDamage");
    }
    if (family === "heart") { target = t("enemies.allPlayerTowersInRangeNoBlock"); resolution = t("enemies.centeredAreaDamageFallsOffLinearlyWith"); }
    if (family === "minus") {
      target = t("enemies.atLaunchPrefersTheNearestFlyingTower");
      resolution = t("enemies.twoAcceleratingHomingShotsFromOppositeEnds");
    }
    attack.fields = [f("towers.targeting", target), f("towers.attackSpeed", detailAttackSpeed(speed, attackIntervalMs(speed))),
      f("towers.perHit2", damage), f("enemies.volleyHits", detailSupplement(`${shots} ` + t("towers.shotsPerVolley"), t("towers.hitsPerShot") + Array.from({ length: shots }, (_, i) => volleyHitsAt(hits, i)).join("/"))),
      f("towers.resolution", resolution)];
    if (family === "minus") attack.fields.push(f("enemies.perShot", t("enemies.twoSimultaneousProjectilesResolvedIndependently")));
    if (mode === "mortar") attack.fields.push(f("enemies.cycle", t("enemies.theAttackIntervalStartsAfterTheFull")));
    if (ranged) attack.description = description;
  }
  const passive = (key: MessageKey, text: string, range?: RangeDefinition, fields: DetailSection["fields"] = []) => {
    sections.push({ title: t(key), tag: t("enemies.passive"), tone: "passive", fields, description: text, ranges: range ? [detailRange(range)] : [] });
  };
  const aura = (key: MessageKey, range: RangeDefinition, effect: string, recipients: string, stacking: string) => {
    sections.push({ title: t(key), tag: t("towers.persistentAura"), tone: "aura", ranges: [detailRange(range)], fields: [
      f("towers.recipients", recipients), f("towers.effect", effect), f("towers.stacking", stacking)],
      description: t("enemies.theAuraIsInactiveWhileItsSource") });
  };
  if (family === "chevronLeader") passive("enemies.halfHpTransformationRam", t("enemies.atHalfMaximumHpPermanentlyChangesTo"), enemyContactRange, [f("enemies.armor", n(CHEVRON_LEADER.assaultArmor)), f("enemies.baseSpeed", n(CHEVRON_LEADER.assaultSpeed)),
      f("enemies.collisionDamage", t("enemies.atkXActualSpeed10MagicDamage"))]);
  const skill = (key: EnemySkillId, text: string, condition?: string) => {
    const definition = ENEMY_SKILLS[key];
    const fields = skillChargeFields(enemySkillCharge(definition, rank));
    fields.push(f("towers.trigger2", condition ?? t("enemies.automaticallyAtFullSp")));
    sections.push({ title: t(definition.nameKey), tag: t("enemies.spSkillAutomatic"), tone: "skill", fields,
      ranges: [detailRange(definition.range)], description: text });
  };
  if (family === "dollar") {
    const power = n((INCITEMENT.attackMultiplier - 1) * 100), haste = n((INCITEMENT.speedMultiplier - 1) * 100);
    skill("incitement",
      t("enemies.grants0PowerAnd1HasteTo", { power: power, haste: haste, rank: INCITEMENT.targetsPerRank * rank, duration: s(INCITEMENT.duration) }),
      t("enemies.fullSpWithAnotherEligibleMinion"));
  } else if (family === "plus") {
    skill("support",
      t("enemies.healsEachOfTheNearest0Ordinary", { value: rank + 1, value2: ENEMY_SKILLS.support.healRatio * 100 }),
      t("enemies.fullSpWithAnotherEligibleMinion"));
  } else if (family === "hexagon") {
    const armor = ENEMY_AURAS.armor, heal = ENEMY_SKILLS.heal;
    aura("enemies.armorAura", armor.range, `+${armor.base + (rank - 1) * armor.perRank} ` + t("enemies.armor2"), t("enemies.enemiesIncludingSelfBossHitboxesTouchingThe"), t("towers.additive"));
    skill("heal",
      t("enemies.healsTheInjuredEnemyWithTheLowest", { value: heal.healRatio * 100, healRatio: n(stats.hp * heal.healRatio) }),
      t("enemies.fullSpAndAnInjuredTargetIn"));
  } else if (family === "angelPentagon" || family === "archangelHeptagon") {
    const arch = family === "archangelHeptagon";
    const id = arch ? "ascension" : "wings", flight = ENEMY_SKILLS[id];
    skill(id,
      t("enemies.nonHighFlightEnemiesGainFlyingAnd", { speedMultiplier: flight.speedMultiplier }));
    if (arch) passive("enemies.archangelFlight", t("enemies.permanentlyFlyingExtraFlightEffectsGrantHigh"), undefined, [f("enemies.entryHighFlight", s(ARCHANGEL_ENTRY.highFlightDuration)), f("enemies.entrySpeed", `${ARCHANGEL_ENTRY.speedMultiplier}x`)]);
  } else if (family === "hexSpellBulwark") {
    const resistance = ENEMY_AURAS.resistance;
    aura("enemies.resistanceAura", resistance.range, `+${resistance.base + (rank - 1) * resistance.perRank} ` + t("enemies.mr"), t("enemies.sameLaneEnemiesIncludingSelf"), t("towers.additive"));
  }
  if (family === "chargingHexagon" || family === "heart") {
    aura("enemies.advanceAura", ENEMY_AURAS.advance.range, `+${n((ENEMY_AURAS.advance.speedMultiplier - 1) * 100)}% ` + t("enemies.speed"), t("enemies.enemiesToTheRightInTheSame"), t("enemies.strongestAdvanceAuraOnly"));
  }
  if (family === "heart") {
    skill("lead",
      t("enemies.movesOrdinaryMinionsDirectlyIntoTheCaster"),
      t("enemies.fullSpAndAnEligibleTargetIn"));
  }
  if (mode === "blockedDetonator") passive("enemies.blockedDetonation", description, enemyContactRange, [f("enemies.continuousBlock", s(blockedDetonation!.delay)), f("enemies.detonationDamage", damage)]);
  if (mode === "siegeRam") passive("enemies.ramSplit", description, enemyContactRange, [f("enemies.ramDamage", damage), f("enemies.acceleration", t("enemies.4xBaseSpeedAfter7Cells"))]);
  if (mode === "mace") passive("enemies.reboundingRam", description, enemyContactRange, [f("enemies.damageMultiplier", t("enemies.actualSpeed10X0Atk", { value: n(stats.attackMultiplier * 100) })), f("enemies.splitRank", `${rank}`),
      f("enemies.acceleration", t("enemies.acceleratesFromRestTowardItsFacing4x"))]);
  if (family === "slopeTriangle") passive("enemies.rampLaunch", description, enemyContactRange, [f("enemies.condition", t("enemies.currentlyBlockedContactingMinionVelocityMatchesRamp")), f("enemies.flightDistance", t("enemies.15CellsPer10ActualSpeed"))]);
  if (family === "burrowArrow") passive("enemies.cargoBurrow", description, enemyContactRange, [f("enemies.cargoLimit", t("enemies.totalRank0", { value: rank * 5 })), f("enemies.burrowTrigger", t("enemies.fullCargoOr6sAfterEntry"))]);
  if (family === "parentheses") passive("enemies.carrier", description, enemyContactRange, [f("enemies.capacity", `${rank + 1}`), f("enemies.hpAtkContribution", `${PASSENGER_STAT_RATIO * 100}%`)]);
  if (family === "equals") passive("enemies.healthLink", description, battlefieldRange, [f("enemies.linkCapacity", `${stats.healthLinkCapacity}`), f("towers.trigger", t("enemies.onceOnEntryNearestTargetsFirst"))]);
  if (family === "circle") passive("enemies.deathSplit", rank > 1
    ? t("enemies.onDeathTriesToSpawnRank0", { value: rank - 1 })
    : t("enemies.rankIDoesNotSplitHigherRanks"));
  if (["tilde", "triangle", "square", "trapezoid"].includes(family)) passive("enemies.traits", description);
  const minFlag = stats.minFlag ?? 0;
  const spawnRestrictions = [
    ...(stats.minWave ? [t("enemies.fromWave0", { minWave: stats.minWave })] : []),
    ...(minFlag ? [t("enemies.fromFlag0StagesMayOverrideThe", { minFlag: minFlag })] : [])
  ];
  const growth = enemyArchetypes[family].growth;
  const changes = Object.entries(growth).map(([key, value]) => key === "damage"
    ? `${t("enemies.attackMultiplier")} +${n(value! / stats.attackPower * 100)}% ${t("label.atk")}`
    : `${growthLabels[key] ? t(growthLabels[key]) : key} +${n(value!)}`);
  sections.push({ title: t("enemies.rankSpawn"), tag: t("enemies.baseRules"), tone: "passive", fields: [
    f("enemies.panelGrowthPerRank", changes.join("\n") || t("enemies.noPanelGrowth")),
    f("enemies.regularSpawnRestriction", leader ? t("enemies.fixedFlagWaveLeaderOutsideRegularWeight")
      : spawnRestrictions.join("\n") || "/"),
    f("enemies.naturalSpawnRankCap", enemyArchetypes[family].spawnRankCap?.toString() ?? t("enemies.noFixedCapDeterminedByStage")) ] });
  return sortDetailSections(sections);
}
