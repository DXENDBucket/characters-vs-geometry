import { localizedEnglish as j } from "./i18n";
import { localizeEncyclopediaEntry, type EncyclopediaEntry } from "./encyclopedia";
import { wordDefinitions, type WordDefinition } from "./data/words";
import { getLanguage } from "./i18n";
import { isCardUnlocked } from "./progress";
import type { CardId } from "./types";

export function isWordDiscovered(word: string, unlocked: (id: CardId) => boolean = isCardUnlocked) {
  return [...word].every(letter => unlocked(letter.toUpperCase() as CardId) || unlocked(letter.toLowerCase() as CardId));
}

function wordEffectDescription(definition: WordDefinition, zh: boolean) {
  const descriptions: string[] = [];
  const percent = (ratio: number) => Math.round(ratio * 10000) / 100;
  if (definition.spRecoveryBonus !== undefined) descriptions.push(zh
    ? `所在整条直线上的塔技力自然恢复速度 +${percent(definition.spRecoveryBonus)}%。同类恢复速度加成加算；不增加初始技力或直接获得的技力，也不会绕过技能持续期间的停止回复。`
    : j("Towers on the entire line gain +{0}% natural SP recovery speed, additive with other recovery-speed bonuses. Does not increase initial or directly granted SP, or bypass recovery pauses during active skills.", [percent(definition.spRecoveryBonus)]));
  if (definition.overhealTransfer) descriptions.push(zh
    ? "所在整条直线上的塔获得过量治疗时，将溢出量转移给最近的受伤友塔，不限制接收者所在行。按塔之间的逻辑格子距离选择，兼容 &；不选择同一共享生命池内的塔。转移治疗正常受到接收者的治疗加成，但不能再次转移。"
    : j("Towers on the entire line transfer overhealing to the nearest injured friendly tower, without restricting its row. Uses logical tower-cell distance, including & swaps, and excludes members of the same shared health pool. Received-healing bonuses apply to the transfer, but it cannot transfer again."));
  if (definition.physicalReduction) descriptions.push(zh
    ? `全局唯一。全场所有防御型塔最大生命值 +${percent(definition.maxHpBonus ?? 0)}%，受到的物理伤害降低 ${percent(definition.physicalReduction.idle)}%，正在阻挡敌怪时提升为 ${percent(definition.physicalReduction.blocking)}%。先计算升级增加的基础生命，再加算 Words 等百分比生命加成；最大生命值变化保持当前血量比例。物理减伤在护甲结算后生效，不影响法术或真实伤害。`
    : j("Globally unique. All defense towers gain +{0}% max HP and {1}% physical damage reduction, increased to {2}% while blocking. HP percentages add with Words and apply after base HP from upgrades, preserving current health ratios. Physical reduction applies after armor and does not affect magic or true damage.", [percent(definition.maxHpBonus ?? 0), percent(definition.physicalReduction.idle), percent(definition.physicalReduction.blocking)]));
  const lengthBonus = definition.formationLengthBonus;
  if (lengthBonus) descriptions.push(zh
    ? `全局唯一。按场上所有完整单词组合的长度总和，使所有塔的攻击力和最大生命值每单位长度各 +${percent(lengthBonus.perLetter)}%，最多各 +${percent(lengthBonus.cap)}%。计入 Words 自身，以及因全局唯一限制而候补的组合；相同单词的不同组合分别计数，重合字母可重复计数。攻击力加成与其他同类加成加算；生命加成作用于升级后的最大生命值。组合增加、消失或失效时更新，最大生命值变化保持当前血量比例，共享生命网络同样适用。`
    : j("Globally unique. Each letter across all complete word formations grants every tower +{0}% ATK and max HP, capped at +{1}% each. Counts Words itself and standby globally unique formations. Separate formations count separately, including overlapping letters. ATK bonuses add together; the HP bonus scales level-adjusted max HP. Updates when formations change, preserving current health ratios, including shared health pools.", [percent(lengthBonus.perLetter), percent(lengthBonus.cap)]));
  const burn = definition.burningOnHit;
  if (burn) descriptions.push(zh
    ? `所在整条直线上的塔造成伤害后，对受击目标施加强度为该次减伤前伤害 ${percent(burn.ratio)}% 的燃烧，持续 ${burn.duration / 1000} 秒。强度不预先扣除护甲、法抗和难度减免。燃烧立即造成第一次法术伤害，之后每秒一次，共 ${Math.ceil(burn.duration / 1000)} 次；跳伤正常计算法抗和减免。每次独立叠加，燃烧无伤害来源，不会再次触发单词的伤害附加效果。`
    : j("Towers on the entire line apply Burning after dealing damage, with strength equal to {0}% of the hit's pre-mitigation damage for {1}s. Burning deals magic damage immediately, then once per second, for {2} ticks. Resistance and damage reduction apply to each tick, not to its initial strength. Applications stack independently. Burning has no source and cannot trigger word on-hit effects.", [percent(burn.ratio), burn.duration / 1000, Math.ceil(burn.duration / 1000)]));
  if (definition.chainOnHit !== undefined) descriptions.push(zh
    ? `所在整条直线上的塔造成单体伤害后，向受击目标最近的另一名敌人弹射一次，造成原命中减伤前伤害的 ${percent(definition.chainOnHit)}%，保留伤害类型。可以弹射到 Boss，原目标被击杀也可触发；无其他可选目标时不弹射。爆炸、激光和其他范围伤害不触发，包括大 S 的技能。弹射保留原塔归属，可以触发 FIRE、ICE 等效果，但不再触发 CHAIN。每次多重判定独立处理，不合并伤害。`
    : j("Single-target hits from towers on the entire line bounce once to the nearest other enemy, including bosses, for {0}% of the original pre-mitigation damage with the same damage type. Lethal hits also bounce if another target exists. Explosions, lasers and other area damage, including S's skill, do not trigger CHAIN. Bounces keep the original tower as their source and can trigger FIRE or ICE, but not CHAIN again. Multiple hits remain separate.", [percent(definition.chainOnHit)]));
  if (definition.cardCooldownBonus !== undefined) descriptions.push(zh
    ? `全局卡牌冷却速度 +${percent(definition.cardCooldownBonus)}%，包含小 c 和高费用卡牌。与其他同类冷却速度加成加算，再乘以小 c 的倍率。例如配合一个一级小 c，符合小 c 条件的卡牌为 1.3 × 2 = 2.6 倍速；其余卡牌为 1.3 倍速。不影响技能技力或工具冷却。`
    : j("All cards gain +{0}% cooldown speed, including c and expensive cards. Add this to other cooldown-speed bonuses before multiplying by c. With one level-1 c active, eligible cards recover at 1.3 × 2 = 2.6 times speed; other cards remain at 1.3. Does not affect SP or tool cooldowns.", [percent(definition.cardCooldownBonus)]));
  if (definition.stasisOnHit !== undefined) descriptions.push(zh
    ? `所在整条直线上的塔造成伤害后，对受击敌怪施加 ${definition.stasisOnHit / 1000} 秒凝滞，移动速度降低 30%。重复命中刷新持续时间，不叠加减速；Boss 不受凝滞影响，无来源伤害不触发。`
    : j("Towers on the entire line apply Stasis for {0}s after dealing damage, reducing enemy movement speed by 30%. Repeated hits refresh the duration without stacking slows. Bosses ignore Stasis; source-free damage cannot trigger this effect.", [definition.stasisOnHit / 1000]));
  if (definition.healingReceivedBonus !== undefined) descriptions.push(zh
    ? `所在整条直线上的塔受到的治疗 +${percent(definition.healingReceivedBonus)}%，包括常规治疗、技能治疗和管道治疗。只增强实际受治疗量，不影响升级增加生命、生命比例调整或受到的伤害。共享生命网络按本次被治疗的塔判定，不重复放大。`
    : j("Towers on the entire line receive +{0}% healing from regular attacks, skills and pipelines. Does not affect HP gained through upgrades, health-ratio adjustments or incoming damage. Shared health pools use the healed member's bonus once.", [percent(definition.healingReceivedBonus)]));
  const stats: Array<[string, string, number | undefined]> = [
    ["攻击力", j("ATK"), definition.attackBonus], ["护甲", j("armor"), definition.armorBonus],
    ["法术抗性", j("magic resistance"), definition.magicResistanceBonus]
  ];
  const bonuses = stats.flatMap(([cn, en, bonus]) => bonus === undefined ? [] :
    [`${zh ? cn : en} ${bonus >= 0 ? "+" : ""}${percent(bonus)}%`]);
  if (bonuses.length) descriptions.push(zh
    ? `所在整条直线上的所有塔${bonuses.join("；")}。效果延伸至网格边缘，包含组成单词的塔；同属性的百分比加成加算。`
    : j("All towers on the entire line gain {0}, including the letters themselves. The line extends to the board edges. Percentage bonuses for each stat add together.", [bonuses.join("; ")]));
  return descriptions.join("\n\n");
}

export function wordEncyclopediaEntries(): EncyclopediaEntry[] {
  const zh = getLanguage().startsWith("zh");
  return [...wordDefinitions].sort((a, b) => a.word < b.word ? -1 : a.word > b.word ? 1 : 0).map(definition => ({
    id: `word:${definition.word}`, word: definition.word, title: definition.word,
    lines: [zh ? "连续排列 · 横向 / 纵向 / 对角线" : j("Consecutive letters · row / column / diagonal"),
      definition.caseSensitive ? (zh ? "区分大小写" : j("Case-sensitive")) : (zh ? "不区分大小写" : j("Case-insensitive")),
      definition.maxActive === undefined ? (zh ? "可同时激活多组；同一座塔不重复获得同词效果。" : j("Multiple formations can be active; each tower receives the same word only once."))
        : (zh ? `全场最多激活 ${definition.maxActive} 组。其余按组成顺序等待，生效组合消失后由最早仍完整的等待组合接替。` : j("Up to {0} active formations. Others wait in formation order; the earliest intact waiting word takes over when an active word disappears.", [definition.maxActive]))],
    description: wordEffectDescription(definition, zh) +
      (zh ? "\n\n金色流动虚线框表示激活，暗红色表示排列正确但未激活。图鉴是否显示不影响单词生效。"
        : j("\n\nGold flowing dashed frames indicate an active word; dark red indicates a valid but inactive formation. Discovery only controls encyclopedia visibility."))
  })).map(localizeEncyclopediaEntry);
}
