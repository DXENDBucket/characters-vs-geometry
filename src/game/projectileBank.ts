import { towerLevel } from "./towerLevels";
import type { TowerState as Tower } from "./towerState";

export const PROJECTILE_BANK_CAPACITY = 128;

export function projectileBankCapacity(tower: Pick<Tower, "level"> & Partial<Pick<Tower, "levelBonus" | "mirrorLevelBonus" | "levelMultiplier">>) {
  const level = Math.floor(towerLevel(tower));
  return PROJECTILE_BANK_CAPACITY * level;
}
