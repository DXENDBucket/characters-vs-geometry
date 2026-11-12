import { localizedEnglish as j } from "./i18n";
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
import { detailText as l, detailField as f, detailNumber as n, detailSeconds as s, detailAttackSpeed, detailSupplement, skillChargeFields, sortDetailSections, type DetailSection } from "./encyclopediaSections";
import type { RangeDefinition } from "./rangeGeometry";
import type { EnemyKind } from "./types";

export const enemyContactRange: RangeDefinition = { shape: { kind: "cells", cells: [[0, 0]] }, label: { zh: "接触／阻挡目标", en: "Contact / blocking target" } };
export const enemyForwardRange: RangeDefinition = { shape: { kind: "lane", start: 0, direction: -1 }, label: { zh: "面朝方向本行，至场地边界", en: "Facing direction, own lane to the board edge" } };
export const battlefieldRange: RangeDefinition = { shape: { kind: "global" } };
export const enemyMortarRange: RangeDefinition = { shape: { kind: "rectangle", halfWidth: ENEMY_MORTAR_RANGE_X / CELL_WIDTH, halfHeight: ENEMY_MORTAR_RANGE_Y / CELL_HEIGHT }, origin: "impact" };
const circle = (radius: number): RangeDefinition => ({ shape: { kind: "circle", radius: radius / CELL_WIDTH } });
const noRegularModes = new Set(["siegeRam", "mace", "blockedDetonator", "companion", "special"]);

export function enemyPreviewAttackSpeed(kind: EnemyKind) {
  const { family, attackMode } = getEnemyRegistration(kind);
  if (family === "chevronLeader") return enemyAttackSpeed(kind);
  return noRegularModes.has(attackMode) || family === "slopeTriangle" ? undefined : enemyAttackSpeed(kind);
}

export function enemyDetailSections(kind: EnemyKind, description: string): DetailSection[] {
  const { definition: stats, family, rank, attackMode: mode, blockedDetonation, leader } = getEnemyRegistration(kind);
  const damageType = l(stats.damageType === "true" ? "真实" : stats.damageType === "magic" ? "法术" : "物理", stats.damageType);
  const attackMultiplier = family === "minus" ? MINUS_ATTACK.multiplier : 1;
  const damage = detailSupplement(`${n(stats.damage * attackMultiplier)} ${damageType}`, `${n(stats.attackMultiplier * attackMultiplier * 100)}% ATK`);
  const speed = enemyPreviewAttackSpeed(kind);
  const ranged = ["ranged", "laser", "mortar"].includes(mode);
  const hits = ranged ? rank : 1, shots = volleyTimingCount(hits);
  const attack: DetailSection = { title: l("常规攻击", j("Regular attack")), tag: l("自动", j("Automatic")), tone: "attack", fields: [] };
  const sections: DetailSection[] = [attack];
  if (family === "chevronLeader") {
    attack.title = l("常规攻击（离子炮）", j("Regular attack (Ion Cannon)"));
    attack.ranges = [detailRange(enemyForwardRange, l("发射方向", j("Firing direction"))),
      detailRange({ shape: { kind: "circle", radius: CHEVRON_LEADER.radiusCells }, origin: "impact" }, l("爆炸范围", j("Blast area")))];
    attack.fields = [f("蓄能时间", j("Charge time"), s(CHEVRON_LEADER.chargeMs)),
      f("中心伤害", j("Center damage"), detailSupplement(`${n(stats.damage * CHEVRON_LEADER.attackMultiplier)} ${damageType}`, "1000% ATK")),
      f("命中方式", j("Resolution"), l("沿面向方向平射，命中首座塔后范围爆炸，随距离线性衰减", j("Straight shot along facing; explodes at the first tower with linear falloff"))),
      f("触发规则", j("Trigger"), l("无需目标；冻结与高空飞行暂停蓄能；不进行普通近战", j("No target required; Frozen and High Flight pause charging; no ordinary melee")))];
  } else if (speed === undefined) {
    attack.tag = l("无", j("None"));
    attack.fields = [f("常规攻击", j("Regular attack"), l("无；见下方触发机制", j("None; see triggered mechanics below")))];
  } else {
    const range = family === "heart" ? circle(HEART_ATTACK_RADIUS) : mode === "mortar" || family === "minus" ? battlefieldRange : ranged ? enemyForwardRange : enemyContactRange;
    attack.ranges = [detailRange(range, l("攻击范围", j("Attack range")))];
    if (mode === "mortar") attack.ranges.push(detailRange(enemyMortarRange, l("落点范围", j("Impact area"))));
    let target = l("攻击阻挡自身的塔", j("Attacks its blocker"));
    let resolution = l("单体近战", j("Single-target melee"));
    if (mode === "ranged" || mode === "laser") target = l("按周期朝移动方向开火，不要求已有目标", j("Fires along movement direction on cooldown; no target required"));
    if (mode === "ranged") resolution = l("弹幕命中首座塔时结算", j("Projectile hit against the first tower"));
    if (mode === "laser") resolution = l("瞬间穿透，命中第一座有法抗的塔后停止；不可反弹", j("Instant piercing beam; stops after the first MR-positive tower; cannot be reflected"));
    if (mode === "mortar") {
      target = family === "pentagon" ? l("自身阻挡者优先，否则最后部署的塔", j("Own blocker first, otherwise the most recently placed tower"))
        : l("自身阻挡者优先，否则阻挡数最多的塔；同数选最后部署", j("Own blocker first, then most enemies blocked; ties favor latest placement"));
      resolution = l("每发重新锁定目标，落点矩形范围伤害", j("Reacquires each shell; rectangular impact damage"));
    }
    if (family === "heart") { target = l("范围内所有我方塔，无需阻挡", j("All player towers in range; no block required")); resolution = l("以自身为中心，伤害随距离线性衰减", j("Centered area; damage falls off linearly with distance")); }
    if (family === "minus") {
      target = l("发射时优先锁定离自身最近的飞行塔，否则锁最近的塔", j("At launch, prefers the nearest flying tower; otherwise the nearest tower"));
      resolution = l("从两端同时发射两颗加速追踪弹，仅命中锁定目标；目标消失后改锁弹幕附近最近的塔，不再优先飞行", j("Two accelerating homing shots from opposite ends, hitting only their locked target; on target loss, retarget the nearest tower to the shot without flight priority"));
    }
    attack.fields = [f("目标规则", j("Targeting"), target), f("攻击速度", j("Attack speed"), detailAttackSpeed(speed, attackIntervalMs(speed))),
      f("单次伤害", j("Per hit"), damage), f("连发与判定", j("Volley / hits"), detailSupplement(`${shots} ` + l("连发", j("shots per volley")), l("各发判定 ", j("hits per shot ")) + Array.from({ length: shots }, (_, i) => volleyHitsAt(hits, i)).join("/"))),
      f("命中方式", j("Resolution"), resolution)];
    if (family === "minus") attack.fields.push(f("每次发射", j("Per shot"), l("两颗同时发射，每颗独立判定", j("Two simultaneous projectiles, resolved independently"))));
    if (mode === "mortar") attack.fields.push(f("周期说明", j("Cycle"), l("整段连发结束后，再等待攻击间隔", j("The attack interval starts after the full volley"))));
    if (ranged) attack.description = description;
  }
  const passive = (zh: string, en: string, text: string, range?: RangeDefinition, fields: DetailSection["fields"] = []) => {
    sections.push({ title: l(zh, en), tag: l("被动机制", j("Passive")), tone: "passive", fields, description: text, ranges: range ? [detailRange(range)] : [] });
  };
  const aura = (zh: string, en: string, range: RangeDefinition, effect: string, recipients: string, stacking: string) => {
    sections.push({ title: l(zh, en), tag: l("常驻光环", j("Persistent aura")), tone: "aura", ranges: [detailRange(range)], fields: [
      f("作用对象", j("Recipients"), recipients), f("效果", j("Effect"), effect), f("叠加规则", j("Stacking"), stacking)],
      description: l("光环来源处于高空飞行时不提供加成。", j("The aura is inactive while its source is in High Flight.")) });
  };
  if (family === "chevronLeader") passive("半血变形（冲撞）", j("Half-HP transformation (Ram)"),
    l("生命降至上限的一半时永久变为 <，取消蓄能但保留朝向。从静止朝面向方向加速，经过 7 格达到 4 倍基础移速；接触塔后造成法术伤害并反弹。回血不会恢复炮击形态。",
      j("At half maximum HP, permanently changes to <, cancels charging and keeps facing. Accelerates from rest to 4x base speed over 7 cells; contact deals magic damage and bounces. Healing does not restore cannon form.")), enemyContactRange,
    [f("护甲", j("Armor"), n(CHEVRON_LEADER.assaultArmor)), f("基础移速", j("Base speed"), n(CHEVRON_LEADER.assaultSpeed)),
      f("碰撞伤害", j("Collision damage"), l("攻击力 × 实际移速 / 10，法术伤害", j("ATK x actual speed / 10, magic damage")))]);
  const skill = (key: EnemySkillId, text: string, condition?: string) => {
    const definition = ENEMY_SKILLS[key];
    const fields = skillChargeFields(enemySkillCharge(definition, rank));
    fields.push(f("触发条件", j("Trigger"), condition ?? l("技力达到上限自动发动", j("Automatically at full SP"))));
    sections.push({ title: l(definition.name.zh, definition.name.en), tag: l("技力技能（自动触发）", j("SP skill (Automatic)")), tone: "skill", fields,
      ranges: [detailRange(definition.range)], description: text });
  };
  if (family === "dollar") {
    const power = n((INCITEMENT.attackMultiplier - 1) * 100), haste = n((INCITEMENT.speedMultiplier - 1) * 100);
    skill("incitement",
      l(`选取距离自身最近的 ${INCITEMENT.targetsPerRank * rank} 个其他小怪，赋予 +${power}% 力量和 +${haste}% 加速，均持续 ${s(INCITEMENT.duration)}；施放后技力继续恢复。排除领袖、Boss、眷属及阳炎爆弹。`,
        j("Grants +{0}% Power and +{1}% Haste to the nearest {2} other minions for {3}. SP recovery continues. Excludes leaders, Bosses, companions and Solar Bombs.", [power, haste, INCITEMENT.targetsPerRank * rank, s(INCITEMENT.duration)])),
      l("满技力，且有合格的其他小怪", j("Full SP with another eligible minion")));
  } else if (family === "plus") {
    skill("support",
      l(`为距离自身最近的 ${rank + 1} 个常规敌怪各恢复施法时自身当前生命值的 ${ENEMY_SKILLS.support.healRatio * 100}%。不选自己、其他加号、领袖、Boss、眷属或阳炎爆弹。按距离选取，不优先选择受伤目标。`,
        j("Heals each of the nearest {0} ordinary enemies for {1}% of the caster's current HP at cast time. Excludes self, other Plus enemies, leaders, Bosses, companions and Solar Bombs. Selects by distance, not missing HP.", [rank + 1, ENEMY_SKILLS.support.healRatio * 100])),
      l("满技力，且有合格的其他小怪", j("Full SP with another eligible minion")));
  } else if (family === "hexagon") {
    const armor = ENEMY_AURAS.armor, heal = ENEMY_SKILLS.heal;
    aura("装甲光环", j("Armor Aura"), armor.range, `+${armor.base + (rank - 1) * armor.perRank} ` + l("护甲", j("armor")),
      l("范围内敌怪，含自身；接触光环的 Boss", j("Enemies including self; Boss hitboxes touching the aura")), l("加算叠加", j("Additive")));
    skill("heal",
      l(`治疗范围内生命比例最低的受伤敌怪，恢复施法者生命上限的 ${heal.healRatio * 100}%（基础面板 ${n(stats.hp * heal.healRatio)} 生命）。不选高空飞行目标。`,
        j("Heals the injured enemy with the lowest HP ratio for {0}% of the caster's max HP ({1} base HP). Excludes High Flight.", [heal.healRatio * 100, n(stats.hp * heal.healRatio)])),
      l("满技力且存在可治疗目标", j("Full SP and an injured target in range")));
  } else if (family === "angelPentagon" || family === "archangelHeptagon") {
    const arch = family === "archangelHeptagon";
    const id = arch ? "ascension" : "wings", flight = ENEMY_SKILLS[id];
    skill(id,
      l(`范围内非高空飞行敌怪获得飞行与 ${flight.speedMultiplier} 倍移速；对括号乘客的效果作用于整个括号。`,
        j("Non-High-Flight enemies gain Flying and {0}x speed; passengers apply the effect to their whole carrier.", [flight.speedMultiplier])));
    if (arch) passive("大天使飞行", j("Archangel Flight"), l("常态飞行；获得额外起飞效果时变为高空飞行，已有双光环变金色，不再增加光环。", j("Permanently Flying; extra flight effects grant High Flight and turn its two existing halos gold.")), undefined,
      [f("入场高空飞行", j("Entry High Flight"), s(ARCHANGEL_ENTRY.highFlightDuration)), f("入场移速", j("Entry speed"), `${ARCHANGEL_ENTRY.speedMultiplier}x`)]);
  } else if (family === "hexSpellBulwark") {
    const resistance = ENEMY_AURAS.resistance;
    aura("术防光环", j("Resistance Aura"), resistance.range, `+${resistance.base + (rank - 1) * resistance.perRank} ` + l("法抗", j("MR")),
      l("同行敌怪，包含自身", j("Same-lane enemies, including self")), l("加算叠加", j("Additive")));
  }
  if (family === "chargingHexagon" || family === "heart") {
    aura("推进光环", j("Advance Aura"), ENEMY_AURAS.advance.range, `+${n((ENEMY_AURAS.advance.speedMultiplier - 1) * 100)}% ` + l("移速", j("speed")),
      l("同一行且位于右侧的敌怪", j("Enemies to the right in the same lane")), l("与同类推进光环取最高值", j("Strongest advance aura only")));
  }
  if (family === "heart") {
    skill("lead",
      l("将区域内普通小怪直接拉到自身所在行。排除领袖、Boss 眷属、已装载及高空飞行单位。同一批心形发动时，每个目标只被分配一次。", j("Moves ordinary minions directly into the caster's lane. Excludes leaders, Boss companions, passengers and High Flight. Simultaneous casters claim each target only once.")),
      l("满技力且区域内有可牵引目标", j("Full SP and an eligible target in the area")));
  }
  if (mode === "blockedDetonator") passive("阻挡自爆", j("Blocked Detonation"), description, enemyContactRange,
    [f("连续阻挡时间", j("Continuous block"), s(blockedDetonation!.delay)), f("爆炸伤害", j("Detonation damage"), damage)]);
  if (mode === "siegeRam") passive("冲撞与分裂", j("Ram & Split"), description, enemyContactRange,
    [f("冲撞伤害", j("Ram damage"), damage), f("移动加速", j("Acceleration"), l("经过 7 格达到 4 倍基础移速", j("4x base speed after 7 cells")))]);
  if (mode === "mace") passive("反弹冲撞", j("Rebounding Ram"), description, enemyContactRange,
    [f("伤害倍率", j("Damage multiplier"), l(`实际移速 / 10 × ${n(stats.attackMultiplier * 100)}% 攻击力`, j("Actual speed / 10 x {0}% ATK", [n(stats.attackMultiplier * 100)]))), f("分裂等级", j("Split rank"), `${rank}`),
      f("移动加速", j("Acceleration"), l("从静止朝面向方向加速，7 格达到 4 倍基础移速", j("Accelerates from rest toward its facing; 4x base speed after 7 cells")))]);
  if (family === "slopeTriangle") passive("斜坡起飞", j("Ramp Launch"), description, enemyContactRange,
    [f("生效条件", j("Condition"), l("自身正被阻挡；接触小怪的速度方向与自身朝向一致", j("Currently blocked; contacting minion velocity matches ramp facing"))), f("飞行距离", j("Flight distance"), l("每 10 实际速度飞 1.5 格", j("1.5 cells per 10 actual speed")))]);
  if (family === "burrowArrow") passive("装载与潜地", j("Cargo & Burrow"), description, enemyContactRange,
    [f("装载上限", j("Cargo limit"), l(`总等级 ${rank * 5}`, j("Total rank {0}", [rank * 5]))), f("潜地条件", j("Burrow trigger"), l("装满或入场 6 秒", j("Full cargo or 6s after entry")))]);
  if (family === "parentheses") passive("装载", j("Carrier"), description, enemyContactRange,
    [f("乘客数量", j("Capacity"), `${rank + 1}`), f("生命／攻击转化", j("HP / ATK contribution"), `${PASSENGER_STAT_RATIO * 100}%`)]);
  if (family === "equals") passive("生命连接", j("Health Link"), description, battlefieldRange,
    [f("连接数量", j("Link capacity"), `${stats.healthLinkCapacity}`), f("触发方式", j("Trigger"), l("入场时一次，最近目标优先", j("Once on entry, nearest targets first")))]);
  if (family === "circle") passive("死亡分裂", j("Death Split"), rank > 1
    ? l(`死亡后在本行与上下相邻行各尝试生成一个 ${rank - 1} 级圆。`, j("On death, tries to spawn rank {0} circles in its lane and both adjacent lanes.", [rank - 1]))
    : l("I 级不分裂；更高等级死亡时分裂为低一级圆。", j("Rank I does not split; higher ranks split into the preceding rank.")));
  if (["tilde", "triangle", "square", "trapezoid"].includes(family)) passive("单位特性", j("Traits"), description);
  const minFlag = stats.minFlag ?? 0;
  const spawnRestrictions = [
    ...(stats.minWave ? [l(`第 ${stats.minWave} 波起`, j("From wave {0}", [stats.minWave]))] : []),
    ...(minFlag ? [l(`第 ${minFlag} 旗起；关卡可覆盖旗帜限制`, j("From flag {0}; stages may override the flag restriction", [minFlag]))] : [])
  ];
  const growth = enemyArchetypes[family].growth;
  const changes = Object.entries(growth).map(([key, value]) => key === "damage"
    ? `${l("攻击倍率", j("Attack multiplier"))} +${n(value! / stats.attackPower * 100)}% ATK`
    : `${l(({ hp: "生命", armor: "护甲", magicResistance: "法抗", speedMultiplier: "移速倍率", weight: "权重", healthLinkCapacity: "连接数" } as Record<string, string>)[key] ?? key, key)} +${n(value!)}`);
  sections.push({ title: l("等级与出场", j("Rank & spawn")), tag: l("基础规则", j("Base rules")), tone: "passive", fields: [
    f("每级面板增量", j("Panel growth per rank"), changes.join("\n") || l("面板不增长", j("No panel growth"))),
    f("常规出场限制", j("Regular spawn restriction"), leader ? l("旗帜波固定领袖，不占常规权重；关卡可指定额外召唤", j("Fixed flag-wave leader, outside regular weight; stages may add summons"))
      : spawnRestrictions.join("\n") || "/"),
    f("自然出场等级上限", j("Natural spawn rank cap"), enemyArchetypes[family].spawnRankCap?.toString() ?? l("无固定上限，取决于关卡", j("No fixed cap; determined by stage"))) ] });
  return sortDetailSections(sections);
}
