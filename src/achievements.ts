import definitions from "./data/achievements.json";
import { levelNodesForChapter } from "./data/chapters";
import { getLevelConfig } from "./data/levels";

const key = "charset-achievements-v1";
// Keep launch requirements fixed when new chapters are added.
const chapters: Record<string, string[]> = {
  main: ["0", "1", "2", "3", "4", "5"],
  ascii: ["AE", "AE2", "AET", "AELM"]
};
const achievements = definitions.map(entry => {
  const ids = entry.chapter ? [entry.chapter] : entry.group ? chapters[entry.group] : [];
  const levels = ids.flatMap(id => levelNodesForChapter(id)).map(node => node.id)
    .filter(id => !getLevelConfig(id).story && !getLevelConfig(id).survival);
  return { ...entry, levels };
});
export type Achievement = typeof achievements[number];

// Independent of imported saves and debug unlocks. -1 is a clear with a breach, 0+ a flawless difficulty.
const clears = new Map<string, number>();
const unlocked = new Set<string>();
const listeners = new Set<(earned: Achievement[]) => void>();
export function onAchievementsEarned(listener: (earned: Achievement[]) => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function persist() {
  try {
    window.localStorage.setItem(key, JSON.stringify({ clears: Object.fromEntries(clears), unlocked: [...unlocked] }));
  } catch { /* A blocked browser store must not interrupt battle settlement. */ }
}

async function syncSteam() {
  const bridge = window.charsetDesktop;
  if (bridge?.identity.mode !== "steam" || !bridge.syncAchievements) return;
  try {
    const active = new Set(await bridge.syncAchievements([...unlocked]));
    for (const { id } of achievements) if (active.has(id)) unlocked.add(id);
    persist();
  } catch { /* Retry locally earned achievements on the next launch. */ }
}

export function initializeAchievements() {
  try {
    const data = JSON.parse(window.localStorage.getItem(key) ?? "{}");
    for (const { id } of achievements) if (Array.isArray(data.unlocked) && data.unlocked.includes(id)) unlocked.add(id);
    for (const [id, value] of Object.entries(data.clears ?? {})) {
      if (typeof value === "number" && Number.isInteger(value) && value >= -1 && value <= 9) clears.set(id, value);
    }
  } catch { /* Start with empty local records if storage is unavailable. */ }
  void syncSteam();
}

export function achievementProgress() {
  return achievements.map(entry => {
    const earned = unlocked.has(entry.id);
    const total = entry.boss ? 1 : entry.levels.length;
    const count = earned ? total : entry.levels.filter(id => (clears.get(id) ?? -2) >= (entry.difficulty ?? -1)).length;
    return { ...entry, count, total, earned };
  });
}

export function recordAchievementClear(levelId: string, flawlessDifficulty?: number) {
  const level = getLevelConfig(levelId);
  if (level.story || (level.survival && !level.bossEndless)) return;
  const best = flawlessDifficulty ?? -1;
  if ((clears.get(levelId) ?? -2) >= best) return;
  clears.set(levelId, best);
  const boss = level.bossKind?.replace(/2$/, "");
  const earned = achievementProgress().filter(entry => !entry.earned &&
    (entry.boss ? entry.boss === boss : entry.total > 0 && entry.count === entry.total));
  for (const entry of earned) unlocked.add(entry.id);
  persist();
  if (!earned.length) return;
  void syncSteam();
  for (const listener of listeners) listener(earned);
}
