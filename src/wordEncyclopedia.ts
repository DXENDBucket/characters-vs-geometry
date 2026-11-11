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
        : (zh ? `全场最多激活 ${definition.maxActive} 组。` : `Up to ${definition.maxActive} active formations.`)],
    description: zh
      ? `所在整条直线上的所有塔攻击力 +${definition.attackBonus * 100}%。效果延伸至网格边缘，包含组成单词的塔；与其他攻击力百分比加成加算。\n\n金色旋转虚线框表示激活，暗红色表示排列正确但未激活。图鉴是否显示不影响单词生效。`
      : `All towers on the entire line gain +${definition.attackBonus * 100}% ATK, including the letters themselves. The line extends to the board edges. This adds to other ATK bonuses.\n\nGold rotating dashed frames indicate an active word; dark red indicates a valid but inactive formation. Discovery only controls encyclopedia visibility.`
  }));
}
