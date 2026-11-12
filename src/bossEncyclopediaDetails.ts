import { t } from "./i18n";
import type { MessageKey } from "./i18n";
import * as config from "./config";
import { DEL_FORMAT } from "./data/delBoss";
import { BOSS_SKILLS, ENDLESS_WINGS_EFFECT } from "./data/bossAbilities";
import { bossSkillCharge } from "./game/bossSkillRules";
import { getLevelConfig } from "./data/levels";
import { bossStatsAtRank, rankedBossFamily, tetrahedronChargeSpeedAtRank, dodecahedronAttacksAtRank } from "./bosses/bossRanks";
import { getEnemyDefinition } from "./registry/enemies";
import { enemyKindAtRank } from "./game/enemyIdentity";
import { detailField as f, detailNumber as n, detailAttackSpeed, skillChargeFields, sortDetailSections, type DetailSection } from "./encyclopediaSections";
import { detailRange } from "./encyclopediaRanges";
import { battlefieldRange, enemyContactRange, enemyMortarRange, enemyForwardRange } from "./enemyEncyclopediaDetails";
import type { RangeDefinition } from "./rangeGeometry";
import type { EncyclopediaEntry } from "./encyclopedia";
import type { BossSkillName } from "./types";

type BossIcon = NonNullable<EncyclopediaEntry["icon"]>;
export function bossPreviewStats(icon: BossIcon, level: number) {
  const base = rankedBossFamily(icon) ? bossStatsAtRank(icon, level) : config.CUBE_BOSS_STATS[icon];
  const phase = icon === "icosahedron" ? getLevelConfig("5-10").bossPhases![level - 1] : undefined;
  return { ...base, hp: phase?.maxHp ?? base.hp, armor: phase?.armor ?? base.armor,
    magicResistance: phase?.magicResistance ?? base.magicResistance, reduction: phase?.finalDamageReduction ?? 0 };
}

export function bossPreviewLimit(icon: BossIcon) {
  return icon === "icosahedron" ? getLevelConfig("5-10").bossPhases!.length : rankedBossFamily(icon) ? 999 : 1;
}

export function bossDetailSections(icon: BossIcon, level: number): DetailSection[] {
  const ico = icon === "icosahedron", rank = ico ? 3 : level;
  const hitboxCells = config.CUBE_BOSS_STATS[icon].hitboxCells;
  const contact: RangeDefinition = { shape: { kind: "rectangle", halfWidth: (hitboxCells ?? config.BOSS_HITBOX_WIDTH / config.CELL_WIDTH) / 2,
    halfHeight: (hitboxCells ?? config.BOSS_HITBOX_HEIGHT / config.CELL_HEIGHT) / 2 },
    labelKey: "bosses.contactWithTheBossHitbox" };
  const column: RangeDefinition = { shape: { kind: "column", halfWidth: .5 } };
  const sections: DetailSection[] = [{ title: t("towers.regularAttack"), tag: t("bosses.contactDamage"), tone: "attack",
    fields: [f("towers.attackSpeed", detailAttackSpeed(60 / config.CUBE_BOSS_CONTACT_INTERVAL, config.CUBE_BOSS_CONTACT_INTERVAL * 1000)),
      f("towers.perHit2", `${config.CUBE_BOSS_CONTACT_DAMAGE} ` + t("towers.physical")),
      f("towers.targeting", t("bosses.towersTouchingTheHitboxTheBossCannot"))], ranges: [detailRange(contact)] }];
  const passive = (key: MessageKey, description: string, ranges: RangeDefinition[] = []) => sections.push({ title: t(key), tag: t("bosses.passiveEvent"), tone: "passive", fields: [], description, ranges: ranges.map(range => detailRange(range)) });
  const skill = (name: BossSkillName, description: string, range: RangeDefinition, condition?: string) => {
    const data = BOSS_SKILLS[name];
    sections.push({ title: t(data.nameKey), tag: t("bosses.spSkillAutomatic"), tone: "skill",
      fields: [...skillChargeFields(bossSkillCharge(name, icon, ico ? level - 1 : 0)),
        f("bosses.triggerRecovery", condition ?? t("bosses.automaticallyAtFullSp"))], description, ranges: [detailRange(range)] });
  };
  if (ico) {
    passive("bosses.phaseRules", t("bosses.p0BaselineDamageReduction1Transitions", { level: level, value: n(bossPreviewStats(icon, level).reduction * 100) }));
  }
  if (icon === "cube") {
    skill("promotion",
      t("bosses.promotes3EligibleMinionsOfRank0", { rank: rank }), battlefieldRange,
      t("bosses.fullSpAndAtLeast3Eligible"));
    skill("advance",
      t("bosses.summonsARank0SquareInEach", { rank: rank }), column);
  }
  if (icon === "del") {
    skill("deleteFormat",
      t("bosses.warnsFor3sGlitchingBetweenDelAnd", { value: DEL_FORMAT.durationMs / 1000 }),
      battlefieldRange,
      t("bosses.recovers1SpSOnlyBelow50"));
    passive("bosses.25HpEvent", t("bosses.firstReaching25HpRepeatsTheHalf"), [battlefieldRange]);
    passive("bosses.50HpEvent", t("bosses.firstReaching50HpRemainsStationaryAnd"), [battlefieldRange]);
    passive("bosses.75HpEvent", t("bosses.firstReaching75HpWarnsTheMiddle"), [battlefieldRange]);
    skill("deleteStack",
      t("bosses.delGlitchesRedFor2sThenLocks"),
      battlefieldRange, t("bosses.automaticallyAtFullSpWhenATower"));
  }
  if (ico && level === 1) {
    skill("ultimateAdvance",
      t("bosses.summonsSquareIiiInEveryCellOf"), { shape: { kind: "column", halfWidth: 1 } });
    for (const alpha of [true, false]) skill(alpha ? "heartbeatAlpha" : "heartbeatBeta",
      t("boss.icosahedron.heartbeat.description", { value: (alpha ? [2, 4, 6] : [1, 3, 5, 7]).join(t("format.laneSeparator")) }), column);
  }
  if (icon === "tetrahedron" || ico && level === 2) {
    const condition = t("bosses.atFullSpNaturalRecoveryPermanentlyDoubles");
    skill("charge",
      t("bosses.enemiesGain0XSpeedSuppressionGains", { rank: ico ? 2.5 : tetrahedronChargeSpeedAtRank(rank), TETRAHEDRON_BOSS_CHARGE_SUPPRESSION_SP_GAIN: config.TETRAHEDRON_BOSS_CHARGE_SUPPRESSION_SP_GAIN }), battlefieldRange, condition);
    skill("impact",
      t("bosses.summonsRank0InvertedTrianglesAcrossTwo", { rank: rank, TETRAHEDRON_BOSS_IMPACT_CHARGE_SP_GAIN: config.TETRAHEDRON_BOSS_IMPACT_CHARGE_SP_GAIN }), { shape: { kind: "column", halfWidth: 1 } }, condition);
    skill("suppression",
      t("bosses.summonsRank0ShootingTrianglesInEach", { rank: rank, TETRAHEDRON_BOSS_SUPPRESSION_IMPACT_SP_GAIN: config.TETRAHEDRON_BOSS_SUPPRESSION_IMPACT_SP_GAIN }), column, condition);
    skill("desperation",
      t("bosses.enemiesTouchingTheBossGainPermanentPower", { TETRAHEDRON_BOSS_DESPERATION_CHARGE_SP_GAIN: config.TETRAHEDRON_BOSS_DESPERATION_CHARGE_SP_GAIN }), contact,
      t("bosses.recoversOnlyAt50HpOrLower"));
    passive("bosses.halfHpCriticalHp", t("boss.tetrahedron.hpThresholds.description", { rank, value: ico ? 5 : 2, value2: t(ico ? "bossArea.everyCell" : "bossArea.rightmostFiveColumns") }));
    if (ico) skill("leap",
      t("bosses.summonsRampTriangleIiiInEachLane"), column);
  }
  if (icon === "dodecahedron" || ico && level === 3) {
    const companionRank = ico ? 1 : rank, attacks = dodecahedronAttacksAtRank(companionRank);
    const companion = getEnemyDefinition(enemyKindAtRank("dodecahedronCompanion", companionRank));
    passive("bosses.companionsProtection", t("bosses.0Rank1CompanionsEachWith2", { value: ico ? 7 : 3, companionRank: companionRank, hp: n(companion.hp), armor: companion.armor, magicResistance: companion.magicResistance }));
    passive("bosses.companionActions", t("boss.dodecahedron.companionCycle.description", { companionLaserHits: attacks.companionLaserHits, companionMortarHits: attacks.companionMortarHits, value: t(ico ? "companionFormation.onePerLane" : "companionFormation.offsetLanes") }), [enemyForwardRange, enemyMortarRange]);
    passive("bosses.companionDeathRetaliation", ico
      ? t("bosses.deaths1357LasersAcross")
      : t("bosses.firstDeathLasersAcrossThreeLanes0", { deathLaserHits: dodecahedronAttacksAtRank(rank).deathLaserHits }), [{ shape: { kind: "lane", start: 0, direction: -1, halfHeight: ico ? 2.5 : 1.5 } }, enemyMortarRange]);
    skill("endlessWings",
      t("bosses.nonFlyingEnemiesTouchingTheBossGain", { value: ENDLESS_WINGS_EFFECT.duration / 1000, speedMultiplier: ENDLESS_WINGS_EFFECT.speedMultiplier }), contact,
      t("bosses.startsRecoveringAfterAllCompanionsDieActivates"));
  }
  if (icon === "octahedron" || ico && level === 4) {
    passive("bosses.sharedHpBodies", t("bosses.at755025HpTelegraphsEach"));
    passive("bosses.leaderReinforcements", t("bosses.onlyAtThe25SplitBulwarksIn", { rank: rank }), [column]);
    passive(ico ? "bosses.finalSurvival" : "bosses.solarShield", ico
      ? t("bosses.thresholdSplitsGrantNeitherInvincibilityNorSun")
      : t("bosses.entryAndEachSplitWarningImmediatelyShield"));
  }
  return sortDetailSections(sections);
}
