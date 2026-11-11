import type Phaser from "phaser";
import type { DamageHitOptions } from "./damage";
import type { TowerActionListener } from "./towerActions";
import type { ScheduleBattleAction } from "./battleActions";
import type { ProjectileMotionFrame } from "./projectileMotion";
import type { TowerState } from "./towerState";
import type { CardDefinition, CardId, CubeBoss, DamageType, Enemy, EnemyProjectile, MortarProjectile, Projectile, Tower } from "../types";

export interface CombatRuntime {
  getDefinition: (id: CardId) => CardDefinition;
  enemyHpMultiplier?: () => number;
  onTowerAction?: TowerActionListener;
  projectileMotion?: ProjectileMotionFrame;
  scheduleBattleAction: ScheduleBattleAction;
  scene: Phaser.Scene;
  enemies: Enemy[];
  towers: Tower[];
  boss: CubeBoss | null;
  occupied: Map<string, Tower>;
  battleTime: number;
  projectiles: Projectile[];
  enemyProjectiles: EnemyProjectile[];
  mortarProjectiles: MortarProjectile[];
  damageEnemy: (enemy: Enemy, damage: number, damageType: DamageType, sourceTower?: Tower, options?: DamageHitOptions) => boolean;
  damageBoss: (damage: number, damageType: DamageType, targetPart?: CubeBoss, sourceTower?: Tower, options?: DamageHitOptions) => boolean;
  damageTower: (tower: Tower, damage: number, damageType: DamageType) => void;
  storeBlockedEnemies: (tower: Tower, definition: CardDefinition) => void;
  gainChars: (amount: number, x: number, y: number, source?: TowerState) => void;
  spawnTower: (id: CardId, lane: number, column: number, level: number, facingDirection?: -1 | 1, source?: TowerState) => Tower | null;
  isCellDeployable?: (lane: number, column: number) => boolean;
  triggerTrapTower: (tower: Tower, target: Enemy | CubeBoss | "boss") => void;
  triggerShockTower: (tower: Tower) => void;
  onEnemyReachedBase: (enemy: Enemy) => boolean;
}

export type CardReadinessRuntime = Pick<
  CombatRuntime,
  "enemies" | "towers" | "boss" | "occupied" | "battleTime" | "isCellDeployable"
>;

export type CardBehaviorRuntime = Pick<
  CombatRuntime,
  | "scene"
  | "enemies"
  | "towers"
  | "boss"
  | "occupied"
  | "battleTime"
  | "projectiles"
  | "mortarProjectiles"
  | "damageEnemy"
  | "damageBoss"
  | "damageTower"
  | "storeBlockedEnemies"
  | "gainChars"
  | "spawnTower"
  | "isCellDeployable"
>;

export type EnemySpawnRuntime = Pick<CombatRuntime, "scene" | "enemies" | "enemyHpMultiplier">;

export type EnemyAdvanceRuntime = Pick<
  CombatRuntime,
  | "onTowerAction"
  | "projectileMotion"
  | "scheduleBattleAction"
  | "scene"
  | "battleTime"
  | "enemies"
  | "towers"
  | "boss"
  | "occupied"
  | "enemyProjectiles"
  | "mortarProjectiles"
  | "damageTower"
  | "damageEnemy"
  | "damageBoss"
  | "triggerTrapTower"
  | "triggerShockTower"
  | "onEnemyReachedBase"
>;
