import * as battleMath from "./battleMath";
import { HOMING_GROUND_DAMAGE_MULTIPLIER } from "./cardAttackConfigs";
import type { DamageHitOptions } from "./damage";
import { enemyHomingHit, steerEnemyHomingProjectile } from "./enemyHomingProjectiles";
import { CHEVRON_LEADER } from "../data/chevronLeader";
import { ENEMY_MORTAR_AREA, ENEMY_MORTAR_RANGE_X, ENEMY_MORTAR_RANGE_Y } from "../data/enemyCombatConfig";
import { rangeContains } from "../rangeGeometry";
import { towerAreaTargets, towerDamageReceiver } from "./towerOccupancy";
import { towerBehaviorType } from "./towerIdentity";
import { BOARD_X, BOARD_Y, CELL_HEIGHT, CELL_WIDTH, COLUMNS, LANES, palette } from "../config";
import { getCardDefinition } from "../registry/cardDefinitions";
import { enemyIsBossCompanion } from "../registry/enemies";
import { damageEffectColor, damageEffectTextColor } from "../data/damageColors";
import type { DamageType } from "../types";
import type { EnemyState as Enemy } from "./enemyState";
import type { TowerState as Tower } from "./towerState";
import type { BossState as CubeBoss } from "./bossState";
import { reflectedProjectileSpec, type ProjectileState as Projectile, type EnemyProjectileState as EnemyProjectile,
  type MortarProjectileState as MortarProjectile, type TowerProjectileSpec, type MortarProjectileSpec } from "./projectileState";
import type { ProjectilePresentation } from "./projectilePresentation";
import { isEnemyProjectileOutOfBounds, isTowerProjectileOutOfBounds } from "./projectileBounds";
import { enemyIsBurrowed, enemyIsHighFlying } from "./enemyCombatRules";
import { forEachInitial, forEachSnapshot } from "./iteration";
import { repeatHits } from "./volley";
import { forEachProjectileHit } from "./projectileIntegrity";
import { movementSpeedMultiplier, slowAuraSources, type SlowAuraSources } from "./slowAura";
import { enemyIsSolarBomb } from "./enemyIdentity";
import { redirectOrientedTarget } from "./orientationRules";
import { gatherProjectile, gatheringIsActive } from "./gatheringRules";
import { applyStatusEffect } from "./statusEffects";
import {
  bossPartAtPoint,
  bossPartDistanceSqToPoint,
  bossPartInRadius,
  bossParts,
  bossHealthRoots, forEachLocalBossPart, forEachBossAreaHit, bossPartIntersectsRect,
  clampXToBossPart,
  clampYToBossPart,
  findBossPart,
  pointInBossBounds,
  pointInTowerBounds
} from "./unitGeometry";
import { towerDamageType, towerFacingDirection } from "./towerRules";
import { segmentEnemyHitTime, type ProjectileMotionFrame } from "./projectileMotion";

const gridCellKey = (lane: number, column: number) => `${lane}:${column}`;

export interface ProjectileRuntime {
  routeProjectile?: (projectile: Projectile) => boolean;
  interceptProjectile?: (projectile: EnemyProjectile | MortarProjectile, from: { x: number; y: number }) => boolean;
  onReflection?: (tower: Tower, projectile: EnemyProjectile | MortarProjectile) => boolean | void;
  presentation: ProjectilePresentation;
  createProjectile(spec: TowerProjectileSpec): Projectile;
  createMortar(spec: MortarProjectileSpec): MortarProjectile;
  projectileMotion?: ProjectileMotionFrame;
  projectiles: Projectile[];
  enemyProjectiles: EnemyProjectile[];
  mortarProjectiles: MortarProjectile[];
  enemies: Enemy[];
  towers: Tower[];
  occupied: Map<string, Tower>;
  battleTime: number;
  getBoss: () => CubeBoss | null;
  damageEnemy: (enemy: Enemy, damage: number, damageType: DamageType, sourceTower?: Tower, options?: DamageHitOptions) => void;
  damageBoss: (damage: number, damageType: DamageType, targetPart?: CubeBoss, sourceTower?: Tower, options?: DamageHitOptions) => void;
  damageTower: (tower: Tower, damage: number, damageType: DamageType) => void;
  slowAuraSources?: SlowAuraSources;
}

type DirectProjectileTargets = Enemy[][];
type EnemyProjectileTransientTargets = Tower[][];
const emptyEnemyProjectileTransientTargets: EnemyProjectileTransientTargets = Array.from({ length: LANES }, () => []);
const DIRECT_ENEMY_HIT_RADIUS = 22;

interface ProjectileScratch {
  directTargets: DirectProjectileTargets;
  transientTargets: EnemyProjectileTransientTargets;
  mortarHits: Tower[];
  reflectors: Tower[];
  bossFalloff: { falloff: number; part: CubeBoss | undefined };
}
const workspaces = new WeakMap<ProjectileRuntime, ProjectileScratch>();
function scratch(runtime: ProjectileRuntime) {
  let value = workspaces.get(runtime);
  if (!value) {
    value = { directTargets: Array.from({ length: LANES }, () => []),
      transientTargets: Array.from({ length: LANES }, () => []),
      mortarHits: [], reflectors: [], bossFalloff: { falloff: 0, part: undefined } };
    workspaces.set(runtime, value);
  }
  return value;
}

export function updateTowerProjectiles(runtime: ProjectileRuntime, seconds: number) {
  if (runtime.projectiles.length === 0) {
    return;
  }

  const slowSources = projectileSlowAuraSources(runtime);
  const gatherers = runtime.towers.filter(tower => gatheringIsActive(tower, runtime.battleTime));
  let directTargets: DirectProjectileTargets | undefined;
  const getDirectTargets = () => {
    directTargets ??= buildDirectProjectileTargets(runtime.enemies, scratch(runtime).directTargets);
    return directTargets;
  };
  const invalidateDirectTargetsIfNeeded = (enemy: Enemy, previousEnemyCount: number) => {
    if (!enemy.inPlay || runtime.enemies.length !== previousEnemyCount) {
      directTargets = undefined;
    }
  };

  forEachInitial(runtime.projectiles, (projectile) => {
    if (runtime.routeProjectile?.(projectile)) {
      removeItem(runtime.projectiles, projectile);
      return;
    }
    if (projectile.type === "chevron") {
      updateHomingProjectile(runtime, projectile, seconds);
    }

    const speedMultiplier = movementSpeedMultiplier(runtime.towers, projectile.x, projectile.y, slowSources);
    let previousX = projectile.x;
    let previousY = projectile.y;
    let motion = runtime.projectileMotion;
    const nextX = projectile.x + projectile.vx * seconds * speedMultiplier;
    const reachedLimitX = projectile.limitDirection < 0 ? nextX <= projectile.maxX : nextX >= projectile.maxX;
    projectile.x = reachedLimitX ? projectile.maxX : nextX;
    projectile.y += projectile.vy * seconds * speedMultiplier;
    runtime.presentation.position(projectile);

    if (gatherers.length > 0 && gatherProjectile(runtime, gatherers, projectile, previousX, previousY)) {
      // Self-damage can remove linked towers and clear projectiles through T's removal effect.
      if (!runtime.projectiles.includes(projectile)) return;
      directTargets = undefined;
      previousX = projectile.x;
      previousY = projectile.y;
      motion = undefined;
    }

    const homingHit = projectile.type === "chevron" ? getHomingProjectileHit(runtime, projectile, previousX, previousY, motion) : undefined;
    const hit = homingHit?.enemy ?? (projectile.type === "chevron" ? undefined :
      findDirectProjectileHit(getDirectTargets(), projectile, previousX, previousY, motion));
    const hitBoss =
      homingHit?.bossPart ??
      (!hit && projectile.type !== "chevron"
        ? bossPartAtPoint(runtime.getBoss(), projectile.x, projectile.y)
        : undefined);

    if (!hit && !hitBoss) {
      if (isTowerProjectileOutOfBounds(projectile, reachedLimitX)) {
        removeProjectile(runtime, runtime.projectiles, projectile);
      }
      return;
    }

    if (projectile.type === "bolt" || projectile.type === "star" || projectile.type === "dollar" || projectile.type === "chevron") {
      if (hit) {
        runtime.presentation.hit(hit.x, hit.y, projectile.damageType);
        const previousEnemyCount = runtime.enemies.length;
        forEachProjectileHit(projectile, damage => {
          if (!hit.inPlay) return;
          runtime.damageEnemy(hit, directImpactDamage(projectile, hit, damage), projectile.damageType, projectile.sourceTower, { singleTarget: true });
          if (hit.inPlay) applyProjectileDebuff(runtime, projectile, hit, runtime.battleTime);
        });
        invalidateDirectTargetsIfNeeded(hit, previousEnemyCount);
      } else {
        runtime.presentation.hit(projectile.x, projectile.y, projectile.damageType);
        forEachProjectileHit(projectile, damage => {
          if (hitBoss && hitBoss.hp > 0) runtime.damageBoss(directImpactDamage(projectile, hitBoss, damage), projectile.damageType, hitBoss, projectile.sourceTower, { singleTarget: true });
        });
      }
    } else {
      const burstX = hit ? hit.x : projectile.x;
      const burstY = hit ? hit.y : projectile.y;
      runtime.presentation.burst(burstX, burstY, projectile.splashRadius, projectile.damageType);
      forEachSnapshot(runtime.enemies, (enemy) => {
        if (enemyIsHighFlying(enemy)) {
          return;
        }

        const dx = enemy.x - burstX;
        const dy = enemy.y - burstY;
        const falloff = radiusFalloffFromDistanceSq(dx * dx + dy * dy, projectile.splashRadius);
        if (falloff <= 0) {
          return;
        }

        const previousEnemyCount = runtime.enemies.length;
        forEachProjectileHit(projectile, damage => {
          if (!enemy.inPlay) return;
          runtime.damageEnemy(enemy, damage * falloff, projectile.damageType, projectile.sourceTower);
          if (enemy.inPlay) applyProjectileDebuff(runtime, projectile, enemy, runtime.battleTime);
        });
        invalidateDirectTargetsIfNeeded(enemy, previousEnemyCount);
      });
      for (const root of bossHealthRoots(runtime.getBoss())) {
        const bossFalloff = bossRadiusFalloff(runtime, root, burstX, burstY, projectile.splashRadius);
        if (bossFalloff.falloff > 0) {
          const { part, falloff } = bossFalloff;
          forEachProjectileHit(projectile, damage => {
            if (part && part.hp > 0) runtime.damageBoss(damage * falloff, projectile.damageType, part, projectile.sourceTower);
          });
        }
      }
    }

    removeProjectile(runtime, runtime.projectiles, projectile);
  });
}

export function updateEnemyProjectiles(runtime: ProjectileRuntime, seconds: number) {
  if (runtime.enemyProjectiles.length === 0) {
    return;
  }

  const slowSources = projectileSlowAuraSources(runtime);
  const gatherers = runtime.towers.filter(tower => gatheringIsActive(tower, runtime.battleTime));
  const transientTargets =
    runtime.towers.length === runtime.occupied.size
      ? emptyEnemyProjectileTransientTargets
      : buildEnemyProjectileTransientTargets(runtime.towers, scratch(runtime).transientTargets);
  forEachInitial(runtime.enemyProjectiles, (projectile) => {
    const from = { x: projectile.x, y: projectile.y };
    if (projectile.appearance === "chevron") {
      runtime.presentation.rotation(projectile, steerEnemyHomingProjectile(projectile, runtime.towers, seconds, runtime.battleTime));
    }
    const speedMultiplier = movementSpeedMultiplier(runtime.towers, projectile.x, projectile.y, slowSources);
    projectile.x += projectile.vx * seconds * speedMultiplier;
    if (projectile.vy !== undefined) projectile.y += projectile.vy * seconds * speedMultiplier;
    runtime.presentation.position(projectile);

    if (runtime.interceptProjectile?.(projectile, from)) {
      removeEnemyProjectile(runtime, runtime.enemyProjectiles, projectile);
      return;
    }
    if (gatherers.length > 0 && gatherProjectile(runtime, gatherers, projectile, from.x, from.y)) {
      // Linked removals can clear this shot; the lane change itself is not a swept trajectory.
      if (!runtime.enemyProjectiles.includes(projectile)) return;
      from.x = projectile.x;
      from.y = projectile.y;
      if (runtime.interceptProjectile?.(projectile, { x: projectile.x, y: projectile.y })) {
        removeEnemyProjectile(runtime, runtime.enemyProjectiles, projectile);
        return;
      }
    }
    const hit = projectile.appearance === "chevron" ? enemyHomingHit(projectile, from)
      : findEnemyProjectileHitTower(runtime.occupied, projectile, transientTargets);

    if (hit) {
      if (towerBehaviorType(hit) === "N") {
        const previousX = projectile.x;
        shiftEnemyProjectile(projectile, hit);
        runtime.presentation.shift(previousX, projectile.y, projectile.x, projectile.y);
        runtime.presentation.position(projectile);
        repeatHits(projectile.hitCount, () => damageShiftTowerSelf(runtime, hit));
        if (isEnemyProjectileOutOfBounds(projectile)) {
          removeEnemyProjectile(runtime, runtime.enemyProjectiles, projectile);
        }
        return;
      }

      if (projectile.appearance !== "ion") runtime.presentation.enemyHit(projectile.x, projectile.y);
      const receiver = towerDamageReceiver(hit);
      const reflectsProjectile = receiver.reflectProjectiles;
      const routedReflection = reflectsProjectile && runtime.onReflection?.(receiver, projectile);
      if (projectile.splashRadius) {
        const x = hit.x, y = hit.y, radius = projectile.splashRadius;
        if (projectile.appearance === "ion") runtime.presentation.ionImpact(x, y, radius, CHEVRON_LEADER.color);
        else runtime.presentation.burst(x, y, radius, projectile.damageType);
        const targets = towerAreaTargets(runtime.towers);
        for (const tower of targets) {
          const dx = tower.x - x, dy = tower.y - y;
          const falloff = radiusFalloffFromDistanceSq(dx * dx + dy * dy, radius);
          if (falloff <= 0) continue;
          forEachProjectileHit(projectile, damage => {
            if (tower.inPlay) runtime.damageTower(tower, damage * falloff, projectile.damageType);
          });
        }
      } else {
        forEachProjectileHit(projectile, damage => runtime.damageTower(hit, damage, projectile.damageType));
      }
      if (reflectsProjectile && !routedReflection) {
        reflectEnemyAttack(runtime, receiver, projectile);
      }
      removeEnemyProjectile(runtime, runtime.enemyProjectiles, projectile);
      return;
    }

    if (isEnemyProjectileOutOfBounds(projectile)) {
      removeEnemyProjectile(runtime, runtime.enemyProjectiles, projectile);
    }
  });
}

export function updateMortarProjectiles(runtime: ProjectileRuntime, seconds: number) {
  if (runtime.mortarProjectiles.length === 0) {
    return;
  }

  const slowSources = projectileSlowAuraSources(runtime);
  forEachInitial(runtime.mortarProjectiles, (projectile) => {
    const from = { x: projectile.x, y: projectile.y };
    syncMortarTarget(runtime, projectile);
    const speedMultiplier = movementSpeedMultiplier(runtime.towers, projectile.x, projectile.y, slowSources);
    projectile.progress = Math.min(1, projectile.progress + (seconds * 1000 * speedMultiplier) / projectile.duration);
    positionMortarProjectile(runtime, projectile);
    if (projectile.owner === "enemy" && runtime.interceptProjectile?.(projectile, from)) {
      removeMortarProjectile(runtime, runtime.mortarProjectiles, projectile);
      return;
    }

    if (projectile.progress < 1) {
      return;
    }

    if (projectile.owner === "enemy") {
      detonateEnemyMortar(runtime, projectile);
    } else {
      detonateTowerMortar(runtime, projectile);
    }
    removeMortarProjectile(runtime, runtime.mortarProjectiles, projectile);
  });
}

function shiftEnemyProjectile(projectile: EnemyProjectile, tower: Tower) {
  projectile.x += projectileShiftDirection(tower) * projectileShiftDistance(tower);
}

function projectileShiftDistance(tower: Tower) {
  const definition = getCardDefinition(towerBehaviorType(tower));
  return (definition.shiftCells ?? 4) * CELL_WIDTH;
}

function projectileShiftDirection(tower: Tower) {
  return -towerFacingDirection(tower);
}

function projectileSlowAuraSources(runtime: ProjectileRuntime) {
  return runtime.slowAuraSources ?? slowAuraSources(runtime.towers);
}

function removeProjectile(runtime: ProjectileRuntime, projectiles: Projectile[], projectile: Projectile) {
  removeItem(projectiles, projectile);
  runtime.presentation.remove(projectile);
}

function enemyProjectileHitRadius(enemy: Enemy) {
  return enemyIsBossCompanion(enemy.kind) ? CELL_WIDTH * 0.475 : DIRECT_ENEMY_HIT_RADIUS;
}

function directImpactDamage(projectile: Projectile, target: Enemy | CubeBoss, damage: number) {
  const groundPenalty = (projectile.sourceBehaviorType ?? projectile.sourceTower?.type) === "x" && !target.statusEffects.some(effect => effect.name === "flying");
  return damage * (groundPenalty ? HOMING_GROUND_DAMAGE_MULTIPLIER : 1);
}

function canEnemyBeDirectlyHit(enemy: Enemy) {
  return enemy.inPlay && !enemyIsBurrowed(enemy) && !enemyIsHighFlying(enemy);
}

function updateHomingProjectile(runtime: ProjectileRuntime, projectile: Projectile, seconds: number) {
  const target = resolveHomingTarget(runtime, projectile);
  const currentSpeed = projectile.speed ?? battleMath.hypot(projectile.vx, projectile.vy);
  const maxSpeed = projectile.maxSpeed ?? currentSpeed;
  const acceleration = projectile.acceleration ?? 0;
  const nextSpeed = Math.min(maxSpeed, currentSpeed + acceleration * seconds);
  projectile.speed = nextSpeed;

  if (target) {
    const targetPoint = homingTargetPoint(projectile, target);
    const angle = battleMath.atan2(targetPoint.y - projectile.y, targetPoint.x - projectile.x);
    projectile.vx = battleMath.cos(angle) * nextSpeed;
    projectile.vy = battleMath.sin(angle) * nextSpeed;
    runtime.presentation.rotation(projectile, angle);
    return;
  }

  if (currentSpeed <= 0) {
    projectile.vx = nextSpeed;
    projectile.vy = 0;
  } else {
    const speedScale = nextSpeed / currentSpeed;
    projectile.vx *= speedScale;
    projectile.vy *= speedScale;
  }
  runtime.presentation.rotation(projectile, battleMath.atan2(projectile.vy, projectile.vx));
}

function resolveHomingTarget(runtime: ProjectileRuntime, projectile: Projectile) {
  const currentTarget = projectile.targetEnemy;
  if (currentTarget?.inPlay && canEnemyBeDirectlyHit(currentTarget)) {
    return currentTarget;
  }

  const currentBossPart = projectile.targetBossPart;
  if (currentBossPart && bossPartIsCurrent(runtime.getBoss(), currentBossPart)) {
    return currentBossPart;
  }

  const nextTarget = closestDirectlyHittableTargetTo(runtime.enemies, runtime.getBoss(), projectile.x, projectile.y);
  projectile.targetEnemy = homingTargetIsEnemy(nextTarget) ? nextTarget : undefined;
  projectile.targetBossPart = nextTarget && !homingTargetIsEnemy(nextTarget) ? nextTarget : undefined;
  return nextTarget;
}

function getHomingProjectileHit(
  runtime: ProjectileRuntime, projectile: Projectile, previousX: number, previousY: number,
  motion?: ProjectileMotionFrame
) {
  const target = projectile.targetEnemy;
  if (target && canEnemyBeDirectlyHit(target) &&
      projectileEnemyHitTime(projectile, target, previousX, previousY, motion) < Infinity) {
    return { enemy: target };
  }

  const bossPart = projectile.targetBossPart;
  if (bossPart && bossPartIsCurrent(runtime.getBoss(), bossPart) && pointInBossBounds(bossPart, projectile.x, projectile.y)) {
    return { bossPart };
  }

  return undefined;
}

function buildDirectProjectileTargets(enemies: Enemy[], directProjectileTargetBuffers: DirectProjectileTargets): DirectProjectileTargets {
  for (const targets of directProjectileTargetBuffers) {
    targets.length = 0;
  }

  for (const enemy of enemies) {
    if (!canEnemyBeDirectlyHit(enemy)) {
      continue;
    }

    if (enemyCanOverlapEveryDirectProjectileLane(enemy)) {
      for (const targets of directProjectileTargetBuffers) {
        targets.push(enemy);
      }
      continue;
    }

    const laneTargets = directProjectileTargetBuffers[enemy.lane];
    if (laneTargets) {
      laneTargets.push(enemy);
    }
  }

  return directProjectileTargetBuffers;
}

function findDirectProjectileHit(
  targets: DirectProjectileTargets, projectile: Projectile, previousX: number, previousY: number,
  motion?: ProjectileMotionFrame
) {
  let firstHit: Enemy | undefined;
  let firstTime = Infinity;
  // Angled/vertical shots keep their launch lane; use the swept Y span for candidate rows.
  // Horizontal shots retain the single-lane fast path. Cross-row enemies are in every bucket.
  const angled = projectile.vy !== 0;
  const firstLane = angled ? Math.max(0, Math.min(LANES - 1,
    Math.floor((Math.min(previousY, projectile.y) - DIRECT_ENEMY_HIT_RADIUS - BOARD_Y) / CELL_HEIGHT))) : projectile.lane;
  const lastLane = angled ? Math.max(0, Math.min(LANES - 1,
    Math.floor((Math.max(previousY, projectile.y) + DIRECT_ENEMY_HIT_RADIUS - BOARD_Y) / CELL_HEIGHT))) : projectile.lane;
  for (let lane = firstLane; lane <= lastLane; lane++) {
    for (const enemy of targets[lane] ?? []) {
      if (!canEnemyBeDirectlyHit(enemy)) continue;
      const time = projectileEnemyHitTime(projectile, enemy, previousX, previousY, motion);
      if (time < firstTime) {
        firstTime = time;
        firstHit = enemy;
        if (time === 0) return firstHit;
      }
    }
  }
  return firstHit;
}

function enemyCanOverlapEveryDirectProjectileLane(enemy: Enemy) {
  return enemy.oscillationCenterY !== undefined || enemyIsSolarBomb(enemy) || enemyIsBossCompanion(enemy.kind);
}

type HomingTarget = Enemy | CubeBoss;

function closestDirectlyHittableTargetTo(enemies: Enemy[], boss: CubeBoss | null, x: number, y: number) {
  let closest: HomingTarget | undefined;
  let closestDistance = Number.POSITIVE_INFINITY;
  for (const enemy of enemies) {
    if (!canEnemyBeDirectlyHit(enemy)) {
      continue;
    }

    const distance = distanceSq(enemy.x, enemy.y, x, y);
    if (distance < closestDistance) {
      closest = enemy;
      closestDistance = distance;
    }
  }

  for (const part of bossParts(boss)) {
    const distance = bossPartDistanceSqToPoint(part, x, y);
    if (distance < closestDistance) {
      closest = part;
      closestDistance = distance;
    }
  }

  return closest;
}

function bossPartIsCurrent(boss: CubeBoss | null, part: CubeBoss) {
  return Boolean(findBossPart(boss, (candidate) => candidate === part));
}

function homingTargetIsEnemy(target: HomingTarget | undefined): target is Enemy {
  return Boolean(target && "inPlay" in target);
}

function homingTargetPoint(projectile: Projectile, target: HomingTarget) {
  if (homingTargetIsEnemy(target)) {
    return target;
  }

  return {
    x: clampXToBossPart(target, projectile.x),
    y: clampYToBossPart(target, projectile.y)
  };
}

function projectileEnemyHitTime(
  projectile: Projectile, enemy: Enemy, x: number, y: number, motion?: ProjectileMotionFrame
) {
  const radius = enemyProjectileHitRadius(enemy);
  return motion ? motion.hitTime(enemy, projectile, x, y, radius) :
    segmentEnemyHitTime(enemy, x - enemy.x, y - enemy.y, projectile.x - enemy.x, projectile.y - enemy.y, radius);
}

function buildEnemyProjectileTransientTargets(towers: Tower[], enemyProjectileTransientTargetBuffers: EnemyProjectileTransientTargets): EnemyProjectileTransientTargets {
  for (const targets of enemyProjectileTransientTargetBuffers) {
    targets.length = 0;
  }

  for (const tower of towers) {
    if (tower.transient && tower.inPlay) {
      enemyProjectileTransientTargetBuffers[tower.lane]?.push(tower);
    }
  }

  return enemyProjectileTransientTargetBuffers;
}

function findEnemyProjectileHitTower(
  occupied: Map<string, Tower>,
  projectile: EnemyProjectile,
  transientTargets: EnemyProjectileTransientTargets
) {
  const column = Math.floor((projectile.x - BOARD_X) / CELL_WIDTH);
  const tower = firstPointHitOccupiedTower(occupied, projectile.sourceLane, column, projectile.x, projectile.y);
  if (tower) {
    return tower;
  }

  for (const candidate of transientTargets[projectile.sourceLane] ?? []) {
    if (candidate.inPlay && pointInTowerBounds(candidate, projectile.x, projectile.y)) {
      return candidate;
    }
  }

  return undefined;
}

function firstPointHitOccupiedTower(
  occupied: Map<string, Tower>,
  lane: number,
  column: number,
  x: number,
  y: number
) {
  const primary = occupiedTowerAtColumn(occupied, lane, column);
  const previous = occupiedTowerAtColumn(occupied, lane, column - 1);
  const primaryHit = primary && pointInTowerBounds(primary, x, y) ? primary : undefined;
  const previousHit = previous && pointInTowerBounds(previous, x, y) ? previous : undefined;
  if (!primaryHit) {
    return previousHit;
  }

  if (!previousHit) {
    return primaryHit;
  }

  return previousHit.placedOrder <= primaryHit.placedOrder ? previousHit : primaryHit;
}

function occupiedTowerAtColumn(occupied: Map<string, Tower>, lane: number, column: number) {
  return column >= 0 && column < COLUMNS ? occupied.get(gridCellKey(lane, column)) : undefined;
}

function removeEnemyProjectile(runtime: ProjectileRuntime, projectiles: EnemyProjectile[], projectile: EnemyProjectile) {
  removeItem(projectiles, projectile);
  runtime.presentation.remove(projectile);
}

function radiusFalloffFromDistanceSq(distanceSq: number, radius: number) {
  if (radius <= 0) {
    return 0;
  }

  const radiusSq = radius * radius;
  if (distanceSq > radiusSq) {
    return 0;
  }

  return 1 - battleMath.sqrt(distanceSq) / radius;
}

function bossRadiusFalloff(runtime: ProjectileRuntime, boss: CubeBoss | null, x: number, y: number, radius: number) {
  const bossRadiusFalloffResult = scratch(runtime).bossFalloff;
  bossRadiusFalloffResult.falloff = 0;
  bossRadiusFalloffResult.part = undefined;
  if (!boss) {
    return bossRadiusFalloffResult;
  }

  forEachLocalBossPart(boss, part => {
    updateBossRadiusFalloffResult(part, bossRadiusFalloffResult, x, y, radius);
  });
  return bossRadiusFalloffResult;
}

function updateBossRadiusFalloffResult(part: CubeBoss, bossRadiusFalloffResult: ProjectileScratch["bossFalloff"], x: number, y: number, radius: number) {
  const falloff = radiusFalloffFromDistanceSq(bossPartDistanceSqToPoint(part, x, y), radius);
  if (falloff > bossRadiusFalloffResult.falloff) {
    bossRadiusFalloffResult.falloff = falloff;
    bossRadiusFalloffResult.part = part;
  }
}

function syncMortarTarget(runtime: ProjectileRuntime, projectile: MortarProjectile) {
  if (projectile.owner === "enemy") {
    projectile.targetTower = redirectOrientedTarget(runtime.towers, projectile.targetTower, runtime.battleTime);
  }
  if (projectile.targetEnemy?.inPlay) {
    projectile.targetX = projectile.targetEnemy.x;
    projectile.targetY = projectile.targetEnemy.y;
    return;
  }

  if (projectile.targetTower?.inPlay) {
    const targetTower = projectile.targetTower;
    if (projectile.owner === "enemy" && towerBehaviorType(targetTower) === "N") {
      if (!projectile.shiftSelfDamageApplied) {
        projectile.shiftSelfDamageApplied = true;
        repeatHits(projectile.hitCount, () => damageShiftTowerSelf(runtime, targetTower));
      }
      projectile.targetX = targetTower.x + projectileShiftDirection(targetTower) * projectileShiftDistance(targetTower);
      projectile.targetY = targetTower.y;
      return;
    }

    projectile.targetX = targetTower.x;
    projectile.targetY = targetTower.y;
  }
}

function damageShiftTowerSelf(runtime: ProjectileRuntime, tower: Tower) {
  const definition = getCardDefinition(towerBehaviorType(tower));
  const damage = definition.selfDamage ?? 0;
  if (damage <= 0) {
    return;
  }

  runtime.damageTower(tower, damage, definition.selfDamageType ?? "true");
}

function positionMortarProjectile(runtime: ProjectileRuntime, projectile: MortarProjectile) {
  const progress = projectile.progress;
  const inverse = 1 - progress;
  const distance = battleMath.hypot(projectile.targetX - projectile.fromX, projectile.targetY - projectile.fromY);
  const controlX = (projectile.fromX + projectile.targetX) / 2;
  const controlY = Math.min(projectile.fromY, projectile.targetY) - 420 - distance * 0.4;

  projectile.x =
    inverse * inverse * projectile.fromX + 2 * inverse * progress * controlX + progress * progress * projectile.targetX;
  projectile.y =
    inverse * inverse * projectile.fromY + 2 * inverse * progress * controlY + progress * progress * projectile.targetY;
  runtime.presentation.mortarPosition(projectile);
}

function detonateEnemyMortar(runtime: ProjectileRuntime, projectile: MortarProjectile) {
  const column = Math.floor((projectile.targetX - BOARD_X) / CELL_WIDTH);
  const lane = Math.floor((projectile.targetY - BOARD_Y) / CELL_HEIGHT);
  runtime.presentation.mortarImpact(BOARD_X + (column + 0.5) * CELL_WIDTH, BOARD_Y + (lane + 0.5) * CELL_HEIGHT,
    ENEMY_MORTAR_RANGE_X, ENEMY_MORTAR_RANGE_Y, {
    color: palette.enemyShot,
    marker: projectile.marker ?? "shell",
    markerText: projectile.markerText,
    markerTextColor: projectile.markerTextColor,
    shape: "cross"
  });

  const hitTowers = scratch(runtime).mortarHits;
  const reflectors = scratch(runtime).reflectors;
  hitTowers.length = 0;
  reflectors.length = 0;

  try {
    for (const tower of towerAreaTargets(runtime.towers)) {
      const dc = Math.floor((tower.x - BOARD_X) / CELL_WIDTH) - column;
      const dl = Math.floor((tower.y - BOARD_Y) / CELL_HEIGHT) - lane;
      if (rangeContains(ENEMY_MORTAR_AREA, dc, dl)) {
        hitTowers.push(tower);
        const receiver = towerDamageReceiver(tower);
        if (receiver.reflectProjectiles) {
          reflectors.push(receiver);
        }
      }
    }

    if (projectile.sourceEnemy?.inPlay) {
      for (let i = reflectors.length - 1; i >= 0; i--) {
        if (runtime.onReflection?.(reflectors[i], projectile)) reflectors.splice(i, 1);
      }
    }
    for (const tower of hitTowers) {
      forEachProjectileHit(projectile, damage => runtime.damageTower(tower, damage, projectile.damageType));
    }

    const sourceEnemy = projectile.sourceEnemy;
    if (!sourceEnemy?.inPlay) {
      return;
    }

    for (const tower of reflectors) {
      reflectEnemyAttack(runtime, tower, projectile);
    }
  } finally {
    hitTowers.length = 0;
    reflectors.length = 0;
  }
}

export function reflectEnemyAttack(runtime: ProjectileRuntime, tower: Tower, projectile: EnemyProjectile | MortarProjectile, atTower = false) {
  const damageType = towerDamageType(tower, projectile.damageType, runtime.battleTime);
  if (!("owner" in projectile)) {
    const incoming = atTower ? { ...projectile, x: tower.x, y: tower.y, sourceLane: tower.lane } : projectile;
    runtime.projectiles.push(runtime.createProjectile(reflectedProjectileSpec(incoming, damageType, tower)));
    runtime.presentation.reflect(incoming.x, incoming.y);
    return;
  }
  const sourceEnemy = projectile.sourceEnemy;
  if (!sourceEnemy?.inPlay) return;
  runtime.mortarProjectiles.push(runtime.createMortar({
    owner: "tower", hitCount: projectile.hitCount,
    partialHitDamage: projectile.partialHitDamage, initialDamageBudget: projectile.initialDamageBudget,
    fromX: tower.x, fromY: tower.y, targetX: sourceEnemy.x, targetY: sourceEnemy.y,
    damage: projectile.damage, damageType, sourceTower: tower,
    rangeX: projectile.rangeX, rangeY: projectile.rangeY,
    marker: projectile.marker, markerText: projectile.markerText,
    markerTextColor: projectile.marker === "text" ? damageEffectTextColor(damageType) : undefined,
    targetEnemy: sourceEnemy
  }));
  runtime.presentation.reflect(tower.x, tower.y);
}

function detonateTowerMortar(runtime: ProjectileRuntime, projectile: MortarProjectile) {
  runtime.presentation.mortarImpact(projectile.targetX, projectile.targetY, projectile.rangeX, projectile.rangeY, {
    color: damageEffectColor(projectile.damageType),
    marker: projectile.marker ?? "shell",
    markerText: projectile.markerText,
    markerTextColor: projectile.marker === "text" ? damageEffectTextColor(projectile.damageType) : undefined,
    shape: projectile.radialFalloff ? "circle" : "rectangle"
  });

  if (projectile.singleTarget) {
    detonateSingleTargetTowerMortar(runtime, projectile);
    return;
  }

  if (projectile.radialFalloff) {
    detonateRadialFalloffTowerMortar(runtime, projectile);
    return;
  }

  const targetX = projectile.targetX;
  const targetY = projectile.targetY;
  forEachSnapshot(runtime.enemies, (enemy) => {
    if (enemyIsHighFlying(enemy)) {
      return;
    }

    if (Math.abs(enemy.x - targetX) > projectile.rangeX || Math.abs(enemy.y - targetY) > projectile.rangeY) {
      return;
    }

    forEachProjectileHit(projectile, damage => {
      if (!enemy.inPlay) return;
      runtime.damageEnemy(enemy, damage, projectile.damageType, projectile.sourceTower);
      if (enemy.inPlay) applyMortarDebuff(runtime, projectile, enemy, runtime.battleTime);
    });
  });
  forEachBossAreaHit(runtime.getBoss(), part => bossPartIntersectsRect(part,
    projectile.targetX - projectile.rangeX, projectile.targetX + projectile.rangeX,
    projectile.targetY - projectile.rangeY, projectile.targetY + projectile.rangeY), bossPart => {
    forEachProjectileHit(projectile, damage => {
      if (bossPart.hp > 0) runtime.damageBoss(damage, projectile.damageType, bossPart, projectile.sourceTower);
    });
  });
}

function detonateRadialFalloffTowerMortar(runtime: ProjectileRuntime, projectile: MortarProjectile) {
  const radius = projectile.rangeX;
  const targetX = projectile.targetX;
  const targetY = projectile.targetY;
  forEachSnapshot(runtime.enemies, (enemy) => {
    if (enemyIsHighFlying(enemy)) {
      return;
    }

    const dx = enemy.x - targetX;
    const dy = enemy.y - targetY;
    const falloff = radiusFalloffFromDistanceSq(dx * dx + dy * dy, radius);
    if (falloff <= 0) {
      return;
    }

    forEachProjectileHit(projectile, damage => {
      if (!enemy.inPlay) return;
      runtime.damageEnemy(enemy, damage * falloff, projectile.damageType, projectile.sourceTower);
      if (enemy.inPlay) applyMortarDebuff(runtime, projectile, enemy, runtime.battleTime);
    });
  });

  for (const root of bossHealthRoots(runtime.getBoss())) {
    const bossFalloff = bossRadiusFalloff(runtime, root, projectile.targetX, projectile.targetY, radius);
    if (bossFalloff.falloff > 0) {
      const { part, falloff } = bossFalloff;
      forEachProjectileHit(projectile, damage => {
        if (part && part.hp > 0) runtime.damageBoss(damage * falloff, projectile.damageType, part, projectile.sourceTower);
      });
    }
  }
}

function detonateSingleTargetTowerMortar(runtime: ProjectileRuntime, projectile: MortarProjectile) {
  const hitRadius = projectile.hitRadius ?? 22;
  const targetX = projectile.targetX;
  const targetY = projectile.targetY;
  let target: Enemy | undefined;
  let targetDistance = Number.POSITIVE_INFINITY;
  for (const enemy of runtime.enemies) {
    if (enemyIsBurrowed(enemy) || enemyIsHighFlying(enemy)) {
      continue;
    }

    const radius = Math.max(hitRadius, enemyProjectileHitRadius(enemy));
    const distance = distanceSq(enemy.x, enemy.y, targetX, targetY);
    if (distance > radius * radius || distance >= targetDistance) {
      continue;
    }

    target = enemy;
    targetDistance = distance;
  }

  if (target) {
    forEachProjectileHit(projectile, damage => {
      if (!target.inPlay) return;
      runtime.damageEnemy(target, damage, projectile.damageType, projectile.sourceTower, { singleTarget: true });
      if (target.inPlay) applyMortarDebuff(runtime, projectile, target, runtime.battleTime);
    });
    return;
  }

  const bossPart = bossPartInRadius(runtime.getBoss(), projectile.targetX, projectile.targetY, hitRadius);
  if (bossPart) {
    forEachProjectileHit(projectile, damage => {
      if (bossPart.hp > 0) runtime.damageBoss(damage, projectile.damageType, bossPart, projectile.sourceTower, { singleTarget: true });
    });
  }
}

function removeMortarProjectile(runtime: ProjectileRuntime, projectiles: MortarProjectile[], projectile: MortarProjectile) {
  removeItem(projectiles, projectile);
  runtime.presentation.remove(projectile);
}

function applyProjectileDebuff(runtime: ProjectileRuntime, projectile: Projectile, enemy: Enemy, time: number) {
  applyDebuff(runtime, enemy, time, projectile.debuff, projectile.debuffDuration);
}

function distanceSq(ax: number, ay: number, bx: number, by: number) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

function applyMortarDebuff(runtime: ProjectileRuntime, projectile: MortarProjectile, enemy: Enemy, time: number) {
  applyDebuff(runtime, enemy, time, projectile.debuff, projectile.debuffDuration);
}

function applyDebuff(
  runtime: ProjectileRuntime,
  enemy: Enemy,
  time: number,
  debuff?: Projectile["debuff"],
  debuffDuration?: number
) {
  if (!debuff || !debuffDuration) {
    return;
  }

  applyStatusEffect(enemy, debuff, debuffDuration, time);
  if (debuff === "stasis") {
    runtime.presentation.stasis(enemy.x, enemy.y);
  }
}

function removeItem<T>(items: T[], item: T) {
  const index = items.indexOf(item);
  if (index >= 0) items.splice(index, 1);
}
