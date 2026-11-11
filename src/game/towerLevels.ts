import type { TowerState } from "./towerState";

// Return the level input; each existing growth rule applies its own softcap afterwards.
export function towerLevel(tower: Pick<TowerState, "level"> & Partial<Pick<TowerState, "levelBonus" | "mirrorLevelBonus" | "levelMultiplier">>) {
  return Math.max(1, (tower.level + (tower.levelBonus ?? 0) + (tower.mirrorLevelBonus ?? 0)) * (tower.levelMultiplier ?? 1));
}
