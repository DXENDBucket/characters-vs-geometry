import type { CardDefinition } from "./types";
import { getLanguage } from "./i18n";
import {
  CELL_WIDTH, GUARDIAN_TOWER_HEAL_RATIO, SPELL_MORTAR_SHOT_COUNT, SPELL_MORTAR_SHOT_INTERVAL
} from "./config";
import { attackIntervalMs } from "./game/attackSpeed";
import { getProjectilePattern } from "./game/cardAttackConfigs";
import { towerRanges } from "./data/towerRanges";
import { detailRange, type DetailRange } from "./encyclopediaRanges";
import { skillChargeFields, sortDetailSections, type DetailField, type DetailSection } from "./encyclopediaSections";
export type { DetailField, DetailSection } from "./encyclopediaSections";
import { isMaxHpUpgradeable, scaledByEffectiveUpgrades, upgradedAttackMultiplier, volleyShotCount, effectiveLevelForLevel } from "./game/upgrades";
import { volleyHitsAt, volleyTimingCount } from "./game/volley";
import { towerSkillData } from "./data/towerAbilities";
import { towerSkillCharge } from "./game/towerSkillRules";
import { UNYIELDING_PERCENT_PER_LEVEL, ZEAL_ATTACK_SPEED_MULTIPLIER } from "./game/towerAuras";

const l = (zh: string, en: string) => getLanguage() === "zh-CN" ? zh : en;
const n = (value: number) => Number.isInteger(value) ? `${value}` : `${Number(value.toFixed(2))}`;
const field = (zh: string, en: string, value: string): DetailField => ({ label: l(zh, en), value });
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
  const damageType = card.damageType === "physical" ? l("物理", "physical") : card.damageType === "true" ? l("真实", "true") : l("法术", "magic");
  const damageValue = `${n(damage)} ${damageType} · ${n(stats.attackMultiplier * 100)}% ATK`;
  const ranges = towerRanges(card);
  const regular: DetailSection = { title: l("常规攻击", "Regular attack"), tag: l("自动", "Automatic"), tone: "attack", fields: [] };
  const sections: DetailSection[] = [regular];
  const skill = towerSkillData(id);
  const trigger = ["F", "f", "i", "l", "r", "G"].includes(id);
  if (card.attackSpeed !== undefined) {
    const healing = card.category === "healing", production = id === "X", utility = ["L", "N", "n", "q", "T", "s"].includes(id);
    const hits = volleyShotCount(id, level), timings = volleyTimingCount(hits);
    const pattern = getProjectilePattern(id);
    const bullets = id === "x" ? 4 : pattern?.shots.length ?? 1;
    regular.title = healing ? l("常规行动 · 治疗", "Regular action · Healing") : production ? l("常规行动 · 生产", "Regular action · Production")
      : utility ? l("常规行动", "Regular action") : regular.title;
    let targeting = l("范围内有可攻击目标时发动", "Requires an attackable target in range");
    if (id === "V") targeting = l("远程优先 → 最终攻击力最高 → 最近", "Ranged first > highest final ATK > nearest");
    if (id === "x") targeting = l("最近的可攻击飞行目标优先，否则最近目标", "Nearest attackable flying target first, otherwise nearest");
    if (healing) targeting = ["e", "g"].includes(id) ? l("范围内所有受伤友方塔，含自身", "All injured friendly towers, including self") : l("优先生命比例最低的受伤友方塔", "Injured friendly towers with lowest HP ratio first");
    if (production || id === "T") targeting = l("不需要目标", "No target required");
    if (id === "s") targeting = l("自身前方最近的可部署空格", "Nearest deployable empty cell ahead");
    if (id === "N" || id === "q") targeting = l("自身阻挡的敌怪", "Enemies blocked by this tower");
    let effect = healing ? `${n(damage)} HP · ${n(stats.attackMultiplier * 100)}% ATK` : damageValue;
    if (production) effect = `${scaledByEffectiveUpgrades(card.produceAmount ?? 0, level)} ` + l("字符", "characters");
    if (utility) effect = id === "s" ? l(`生成等级 ${level} 的小 a`, `Create level ${level} a`) : id === "T" ? l(`自损 ${card.selfDamage} 真实伤害`, `${card.selfDamage} true self-damage`) : l("位移／存储，不造成攻击伤害", "Displacement / storage, no attack damage");
    let hitMode = card.splashRadius ? l(`半径 ${n(card.splashRadius / CELL_WIDTH)} 格范围，距离衰减`, `${n(card.splashRadius / CELL_WIDTH)}-cell radius, distance falloff`) : l("单体", "Single target");
    if (id === "d" || id === "z") hitMode = l("穿透；命中首个有法抗敌怪后停止", "Pierces; stops after first magic-resistant enemy");
    if (id === "k") hitMode = l("范围内全部目标", "All targets in area");
    if (id === "V") hitMode = l("预判落点，飞行 1.2s，可打空", "Predicted landing; 1.2s flight; can miss");
    if (id === "x") hitMode = l("追踪；目标消失后重新索敌", "Homing; retargets only if target disappears");
    if (healing) hitMode = ["e", "g"].includes(id) ? l("范围内全部目标", "All targets in area") : `${card.healTargets ?? 1} ` + l("个目标", "targets");
    regular.ranges = ranges.attack ? [detailRange(ranges.attack)] : [];
    if (ranges.impact) regular.ranges.push(detailRange(ranges.impact, l("命中范围", "Impact area")));
    regular.fields = [field("目标规则", "Targeting", targeting),
      field("攻击速度", "Attack speed", `${n(card.attackSpeed)} · ${seconds(attackIntervalMs(card.attackSpeed))}`),
      field("单次效果", "Per hit", effect),
      field("发射与判定", "Volley / hits", utility || production ? l("每周期一次", "Once per cycle")
        : `${timings} ` + l("连发", "shots per volley") + ` × ${bullets} ` + l(healing ? "次治疗" : "发／次", healing ? "heals per shot" : "projectiles per shot") + ` · ` + l("各发判定 ", "hits per shot ") + Array.from({ length: timings }, (_, i) => volleyHitsAt(hits, i)).join("/")),
      field("命中方式", "Resolution", utility || production ? "/" : hitMode)];
    regular.description = description;
    if (id === "e" || id === "g") regular.description = l("每次治疗覆盖范围内所有受伤塔，包括自身与负生命状态的塔。", "Each pulse heals all injured towers in range, including self and towers with negative HP.");
    if (id === "z") regular.description = l("穿透至首个有法抗的敌怪。命中扣除目标各技能 1 技力，不中断已开启技能；Boss 只受伤害，不被扣技力。", "Pierces through the first magic-resistant enemy. Each hit drains 1 SP from each skill without interrupting active skills; Bosses take damage but lose no SP.");
    if (id === "T") regular.description = l("无论因何原因消失，清除范围内所有弹幕和抛射体。", "On removal for any reason, clears all projectiles and mortars in its area.");
    if (id === "x") regular.fields.push(field("对地修正", "Ground modifier", l(`非飞行目标伤害 -35%：每颗 ${n(damage * .65)}`, `-35% vs non-Flying targets: ${n(damage * .65)} per shot`)));
    if (card.projectileDebuff) regular.fields.push(field("附加状态", "On-hit status", l(card.projectileDebuff === "sunder" ? "碎甲" : "凝滞", card.projectileDebuff === "sunder" ? "Sunder" : "Stasis") + ` · ${seconds(card.projectileDebuffDuration ?? 0)}`));
    if (card.skillDrainOnHit) regular.fields.push(field("技力削减", "SP drain", `${card.skillDrainOnHit} / ` + l("技能，Boss 除外", "skill, excluding Bosses")));
  } else {
    regular.tag = l("无", "None");
    regular.fields = [field("常规行动", "Regular action", id === "@" || id === "?" ? l("随复制对象变化", "Determined by copied tower") : l("无主动常规攻击", "No regular attack"))];
  }

  if (id === "?") sections.push({ title: l("模仿", "Imitation"), tag: l("选卡配置", "Loadout choice"), tone: "passive",
    fields: [field("可选对象", "Eligible targets", l("已解锁的常规塔", "Unlocked regular towers")),
      field("部署费用", "Deployment cost", l("与目标相同", "Same as target")),
      field("卡牌冷却", "Card cooldown", l("目标的 2 倍，独立冷却", "2x target cooldown, independent")),
      field("部署行为", "Deployment", l("立即生效，沿用目标规则", "Immediate, uses target rules"))], description });

  if (id === "^") sections.push({ title: l("等级放大", "Level amplification"), tag: l("天赋", "Trait"), tone: "passive",
    fields: [field("等级倍率", "Level multiplier", `${effectiveLevelForLevel(level) + 1}x`),
      field("生效对象", "Targets", l("同格基础费用 ≤999 的塔", "Same-cell towers costing <=999")),
      field("承伤／阻挡", "Damage / blocking", l("免伤／不阻挡", "Immune / no blocking"))], description });

  if (skill) {
    const name = l(skill.name.zh, skill.name.en), automatic = skill.activation === "automatic";
    const fields = [...skillChargeFields(towerSkillCharge(skill, level)),
      field("选定目标", "Target selection", skill.requiresTarget ? l("手动选定", "Manual targeting") : l("无需手动选定", "No manual targeting"))];
    if (skill.maxCharges) fields.push(field("最大储存次数", "Stored charges", `${skill.maxCharges}`));
    if (id === "y") fields.push(field("燃烧强度", "Burn strength", `${n(damage)} / s · ${n(stats.attackMultiplier * 100)}% ATK`),
      field("燃烧持续", "Burn duration", "5s"), field("同球同目标命中间隔", "Per-ball target interval", "0.75s"));
    if (id === "S") fields.push(field("每发伤害", "Per shell", damageValue), field("连发", "Volley", `${SPELL_MORTAR_SHOT_COUNT} · ${seconds(SPELL_MORTAR_SHOT_INTERVAL)}`));
    if (id === "h") fields.push(field("每目标治疗量", "Healing per target", `${Math.round(stats.maxHp * GUARDIAN_TOWER_HEAL_RATIO)} HP · ` + l(`小 h 生命上限的 ${GUARDIAN_TOWER_HEAL_RATIO * 100}%`, `${GUARDIAN_TOWER_HEAL_RATIO * 100}% of h's max HP`)));
    const effects: Partial<Record<typeof id, string>> = {
      w: l("最多储存两次，每次点击消耗一次。自身进入飞行状态，不再阻挡地面敌人，改为阻挡普通飞行敌人。无法阻挡高空飞行。巡空期间暂停回技；升级会清空技力并结束飞行。", "Stores up to two charges; each click spends one. Becomes Flying: blocks regular Flying enemies instead of ground enemies. Cannot block High Flight. Recovery pauses during patrol. Upgrading clears SP and ends flight."),
      "y": l("每满5技力储存一次，最多7次。点击释放全部已存次数，生成等数量火球，等角度环绕旋转。3秒扩张到半径2.5格，保持3秒，再用3秒收回。每颗火球对同一目标每0.75秒可再命中，分别施加独立燃烧，不刷新旧燃烧。燃烧无来源，不触发命中单词；无法命中高空飞行、潜地、装载中或无敌目标。期间继续充能，结束后才可再次释放。每级增加80%基础燃烧倍率；升级清空储存，不中断已释放火环。", "Every 5 SP stores one charge, up to seven. Click to spend all charges and summon equally spaced orbiting fireballs. Expands to 2.5 cells over 3s, holds for 3s, then retracts over 3s. Each ball can hit a target again after 0.75s, adding an independent burn instead of refreshing it. Source-free burning cannot trigger word on-hit effects. Cannot hit high-flying, burrowed, carried or invincible targets. Charging continues; recasting waits for the ring to finish. Upgrades add 80% of the base burn multiplier and clear stored charges without interrupting an existing ring."),
      o: l("保护自身中心缺角 5×5 内的友方塔：有目标的敌方攻击与技能转向自身，包括已飞出的锁定迫击弹。无目标弹幕、激光和范围攻击不受影响；重叠时优先最近开启者。", "Protects friendly towers in a centered 5x5 area without corners. Redirects targeted enemy attacks and skills to self, including airborne locked mortars. Untargeted projectiles, lasers and area attacks are unaffected; the latest activation takes priority."),
      c: l("基础费用 ≤999 的其他卡槽，冷却速度变为所有激活小 c 的等级和 +1 倍。不加速小 c 自身卡槽。", "Other card slots costing <=999 recover at (sum of active c levels + 1)x speed. Does not speed up c's own slot."),
      h: l("自身或 3×3 内有受伤塔时自动发动：治疗自己，并治疗范围内生命比例最低的一座受伤塔。", "Activates when self or a tower in the centered 3x3 is injured. Heals self and the injured tower with the lowest HP ratio in range."),
      S: l("手动指定全场任意落点，发射三发迫击弹；每发造成 3×3 法术范围伤害。瞄准及连发期间暂停回复，取消瞄准不消耗技力。", "Aim anywhere on the battlefield and fire three mortar shells, each dealing 3x3 magic area damage. Recovery pauses during aiming and firing. Canceling aim costs no SP.")
    };
    const skillRanges = ranges.skill ? [detailRange(ranges.skill)] : [];
    if (ranges.impact) skillRanges.push(detailRange(ranges.impact, l("命中范围", "Impact area")));
    sections.push({ title: name, tag: l("技力技能 · ", "SP skill · ") + (automatic ? l("自动触发", "Automatic") : l("手动触发", "Manual")), tone: "skill", fields, ranges: skillRanges, description: effects[id] ?? description });
  } else if (trigger) {
    sections.push({ title: l("一次性效果", "One-shot effect"), tag: l("触发后消失", "Consumed on trigger"), tone: "skill",
      ranges: ranges.skill ? [detailRange(ranges.skill)] : [],
      fields: [field("触发方式", "Trigger", id === "G" ? l(`部署 ${seconds(card.armTime ?? 0)} 后接触触发`, `Contact after ${seconds(card.armTime ?? 0)} arming`) : l("点击或阻挡接触", "Click or blocking contact")),
        field("单次伤害", "Per hit", damage > 0 ? damageValue : l("无伤害", "No damage")),
        field("判定次数", "Hit count", `${id === "F" ? scaledByEffectiveUpgrades(card.triggerCount ?? 1, level) : card.triggerCount ?? 1}`),
        field("状态持续", "Status duration", card.triggerDebuffDuration ? seconds(id === "r" ? card.triggerDebuffDuration * level : scaledByEffectiveUpgrades(card.triggerDebuffDuration, level)) : "/")], description });
  } else if (["e", "g", "U", "T"].includes(id)) {
    const name = id === "e" ? l("热忱", "Zeal") : id === "g" ? l("不屈", "Unyielding") : id === "U" ? l("等级光环", "Level Aura") : l("迟滞领域", "Slow Field");
    const zeal = Math.round((ZEAL_ATTACK_SPEED_MULTIPLIER - 1) * 100), unyielding = UNYIELDING_PERCENT_PER_LEVEL * level;
    const effect = id === "e" ? l(`攻击速度 +${zeal}%`, `+${zeal}% attack speed`) : id === "g" ? l(`允许负生命：目标基础生命的 ${unyielding}%`, `Negative HP allowance: ${unyielding}% of target base HP`)
      : id === "U" ? l(`额外等级 +${level}`, `+${level} bonus levels`) : l("移动速度变为 1/6", "Movement speed becomes 1/6");
    sections.push({ title: name, tag: l("常驻光环", "Persistent aura"), tone: "aura", ranges: ranges.aura ? [detailRange(ranges.aura)] : [], fields: [
      field("作用对象", "Recipients", id === "U" ? l("基础费用 ≤999 的其他塔", "Other towers costing <=999") : id === "T" ? l("普通单位与弹幕，Boss 除外", "Ordinary units and projectiles, excluding Bosses") : l("友方塔，包含自身", "Friendly towers, including self")),
      field("效果", "Effect", effect), field("叠加规则", "Stacking", id === "U" ? l("加算叠加", "Additive") : id === "g" ? l("取最高值", "Strongest only") : l("同名不叠加", "Does not stack"))] });
  } else if (id === "*" || id === "/") {
    const physical = id === "/";
    sections.push({ title: physical ? l("物理护盾", "Physical Shield") : l("法术护盾", "Magic Shield"), tag: l("管道输出 · 受击触发", "Pipeline output · On hit"), tone: "passive",
      ranges: ranges.passive ? [detailRange(ranges.passive)] : [], fields: [
        field("保护对象", "Recipients", l("范围内友方塔，含自身", "Friendly towers in range, including self")),
        field("抵消比例", "Absorption", physical ? l("3 点库存伤害 → 1 点物理伤害", "3 stored damage → 1 physical damage") : l("3 点库存伤害 → 1 点法术伤害", "3 stored damage → 1 magic damage")),
        field("结算顺序", "Resolution", physical ? l("目标护甲结算后；不影响法术和真伤", "After target armor; not magic or true damage") : l("目标法抗结算后；不影响物理和真伤", "After target MR; not physical or true damage")),
        field("缓存容量", "Capacity", `${128 * level}`),
        field("不足与重叠", "Shortage / overlap", l("部分抵消；多个出口依次补足", "Partial absorption; outlets contribute in order"))], description });
  } else if (card.attackSpeed === undefined) {
    sections.push({ title: l("机制与被动", "Mechanics & passives"), tag: l("特殊机制", "Special behavior"), tone: "passive", fields: [], ranges: ranges.passive ? [detailRange(ranges.passive)] : [], description });
  }
  if (card.reflectAttackMultiplier) sections.push({ title: l("近战反伤", "Melee retaliation"), tag: l("受击被动", "On-hit passive"), tone: "passive",
    fields: [field("触发条件", "Trigger", l("受到近战攻击", "Hit by melee attack")), field("反伤", "Retaliation", `${n(stats.attackPower * card.reflectAttackMultiplier)} ${damageType} · ${n(card.reflectAttackMultiplier * 100)}% ATK`)] });
  return sortDetailSections(sections);
}
