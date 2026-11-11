import type { EncyclopediaEntry } from "./encyclopedia";
import { wordDefinitions } from "./data/words";
import { getLanguage } from "./i18n";
import { isCardUnlocked } from "./progress";
import type { CardId } from "./types";

export function isWordDiscovered(word: string, unlocked: (id: CardId) => boolean = isCardUnlocked) {
  return [...word].every(letter => unlocked(letter.toUpperCase() as CardId) || unlocked(letter.toLowerCase() as CardId));
}

export function wordEncyclopediaEntries(): EncyclopediaEntry[] {
  const zh = getLanguage() === "zh-CN";
  return [...wordDefinitions].sort((a, b) => a.word < b.word ? -1 : a.word > b.word ? 1 : 0).map(definition => ({
    id: `word:${definition.word}`, word: definition.word, title: definition.word,
    lines: [zh ? "连续排列 · 横向 / 纵向 / 对角线" : "Consecutive letters · row / column / diagonal",
      definition.caseSensitive ? (zh ? "区分大小写" : "Case-sensitive") : (zh ? "不区分大小写" : "Case-insensitive"),
      definition.maxActive === undefined ? (zh ? "可同时激活多组；同一座塔不重复获得同词效果。" : "Multiple formations can be active; each tower receives the same word only once.")
        : (zh ? `全场最多激活 ${definition.maxActive} 组。其余按组成顺序等待，生效组合消失后由最早仍完整的等待组合接替。` : `Up to ${definition.maxActive} active formations. Others wait in formation order; the earliest intact waiting word takes over when an active word disappears.`)],
    description: (definition.burningOnHit
      ? zh ? `所在整条直线上的塔造成伤害后，对受击目标施加强度为该次实际伤害 ${Math.round(definition.burningOnHit.ratio * 10000) / 100}% 的燃烧，持续 ${definition.burningOnHit.duration / 1000} 秒。燃烧立即造成第一次法术伤害，之后每秒一次，共 ${Math.ceil(definition.burningOnHit.duration / 1000)} 次。每次独立叠加，燃烧无伤害来源，不会再次触发 FIRE。`
        : `Towers on the entire line apply Burning after dealing damage, with strength equal to ${Math.round(definition.burningOnHit.ratio * 10000) / 100}% of that hit's actual damage for ${definition.burningOnHit.duration / 1000}s. Burning deals magic damage immediately, then once per second, for ${Math.ceil(definition.burningOnHit.duration / 1000)} ticks in total. Each application stacks independently. Burning has no damage source and cannot trigger FIRE again.`
      : definition.cardCooldownBonus !== undefined
      ? zh ? `全局卡牌冷却速度 +${definition.cardCooldownBonus * 100}%，包含小 c 和高费用卡牌。与其他同类冷却速度加成加算，再乘以小 c 的倍率。例如配合一个一级小 c，符合小 c 条件的卡牌为 1.3 × 2 = 2.6 倍速；其余卡牌为 1.3 倍速。不影响技能技力或工具冷却。`
        : `All cards gain +${definition.cardCooldownBonus * 100}% cooldown speed, including c and expensive cards. Add this to other cooldown-speed bonuses before multiplying by c. With one level-1 c active, eligible cards recover at 1.3 × 2 = 2.6 times speed; other cards remain at 1.3. Does not affect SP or tool cooldowns.`
      : zh ? `所在整条直线上的所有塔攻击力 +${(definition.attackBonus ?? 0) * 100}%。效果延伸至网格边缘，包含组成单词的塔；与其他攻击力百分比加成加算。`
        : `All towers on the entire line gain +${(definition.attackBonus ?? 0) * 100}% ATK, including the letters themselves. The line extends to the board edges. This adds to other ATK bonuses.`) +
      (zh ? "\n\n金色流动虚线框表示激活，暗红色表示排列正确但未激活。图鉴是否显示不影响单词生效。"
        : "\n\nGold flowing dashed frames indicate an active word; dark red indicates a valid but inactive formation. Discovery only controls encyclopedia visibility.")
  }));
}
