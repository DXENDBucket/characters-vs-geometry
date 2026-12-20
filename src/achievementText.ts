import type { Achievement } from "./achievements";
import { t, tDynamic } from "./i18n";

export function achievementText(entry: Achievement) {
  if (entry.group && entry.difficulty) {
    const tier = ({ 3: "I", 5: "II", 7: "III" } as Record<number, string>)[entry.difficulty];
    return {
      name: tDynamic("achievement." + entry.group) + " " + tier,
      description: t("achievement.flawless", { group: tDynamic("chapterGroup." + entry.group), difficulty: entry.difficulty })
    };
  }
  const name = tDynamic("achievement." + entry.id.slice(4));
  if (entry.boss) {
    const boss = entry.boss === "del" ? "DEL" : tDynamic("achievement.target." + entry.boss);
    return { name, description: t("achievement.boss", { boss }) };
  }
  return { name, description: t("achievement.chapter", { chapter: tDynamic("chapter." + entry.chapter) }) };
}
