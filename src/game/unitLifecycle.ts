import { removeEnemyFromField } from "./enemyRoster";
import { syncPassengerPositionState } from "./enemyContainerRules";
import { syncTowerTopology } from "./towerTopology";
import { towerBehaviorType } from "./towerIdentity";
import {
  TETRAHEDRON_BOSS_HASTE_DURATION,
  TETRAHEDRON_BOSS_HASTE_MULTIPLIER,
  TETRAHEDRON_BOSS_INVINCIBLE_DURATION
} from "../config";
import { CELL_WIDTH } from "../config";
import { advanceBossPosition, isIcosahedronBoss, isTetrahedronBoss } from "./bossRules";
import { startDelSweep, delSweepActive } from "./delSweep";
import { startDelLaneSweep, delLaneSweepInvincible } from "./delLaneSweep";
import type { DamageType, WaveTracker } from "../types";
import type { BossState as CubeBoss } from "./bossState";
import type { EnemyState as Enemy } from "./enemyState";
import type { TowerState as Tower } from "./towerState";
import type { ProjectileState as Projectile, EnemyProjectileState as EnemyProjectile, MortarProjectileState as MortarProjectile } from "./projectileState";
import type { UnitLifecyclePresentation } from "./unitLifecyclePresentation";
import type { EnemySpawnOptions } from "./waveSpawner";
import { bossFinalStats, enemyDefenseStats } from "./combatStats";
import { calculateDamage, type DamageHitOptions } from "./damage";
import { changeEnemyHealth, detachEnemyHealth } from "./enemyHealth";
import { updateChevronPhase } from "./chevronLeader";
import { destroyContainedEnemies, releaseParenthesisPassengers, releaseBurrowCargo } from "./enemyReleaseRules";
import { enemyIsBurrowed, enemyIsHighFlying } from "./enemyCombatRules";
import { spawnSplitEnemies } from "./enemySplitRules";
import { isPointInSlowAura } from "./slowAura";
import {
  bounceSolarBombFromPoint,
  depleteSolarBomb,
  solarBombDamageMultiplier,
  solarBombIsDepleted
} from "./solarBombRules";
import { enemyIsSolarBomb } from "./enemyIdentity";
import { addFrozenPhysicalDamage, applyStatusEffect, hasStatusEffect } from "./statusEffects";
import { bossParts, bossHealthOwner, forEachBossPart } from "./unitGeometry";
import { changeTowerHealth, syncTowerHealthNetworks, towerHealthDepleted } from "./towerHealthRules";
import { syncUnyieldingAuras } from "./towerAuras";
import { towerFinalStats } from "./unitStatRules";
import { syncTowerOccupancy, towerDamageReceiver, amplifierIsOrphaned } from "./towerOccupancy";
import { addBurningState, advanceBurningState, remainingBurns, BURNING_SPREAD_RADIUS } from "./rules/burning";
import { invalidateEnemyStatus } from "./statusEffects";
import { forEachSnapshot } from "./iteration";
import { getBlockingTowerFromOccupied } from "./enemyBlockingRules";

const gridCellKey = (lane: number, column: number) => `${lane}:${column}`;

export interface UnitLifecycleRuntime {
  presentation: UnitLifecyclePresentation;
  spawnEnemy: (options: EnemySpawnOptions) => void;
  onDetonation?: (tower: Tower) => boolean;
  enemies: Enemy[];
  towers: Tower[];
  projectiles: Projectile[];
  enemyProjectiles: EnemyProjectile[];
  mortarProjectiles: MortarProjectile[];
  occupied: Map<string, Tower>;
  getBoss: () => CubeBoss | null;
  setBoss: (boss: CubeBoss | null) => void;
  getWaveTracker: () => WaveTracker | null;
  bossPhaseIndex: number;
  battleTime: number;
  finalDamageReduction: number;
  onEnemyDefeated: () => void;
  onTowerDamaged: (tower: Tower) => void;
  absorbTowerDamage?: (tower: Tower, damage: number, damageType: DamageType) => number;
  onTowerRemoved?: (tower: Tower) => void;
  onBossDefeated?: (boss: CubeBoss) => boolean;
  endLevel: () => void;
}

const ICOSAHEDRON_FINAL_LOCK_DURATION = 15_000;
const settlingHealth = new WeakSet<Tower[]>();

export function settleTowerHealth(runtime: UnitLifecycleRuntime) {
  if (settlingHealth.has(runtime.towers) || !runtime.towers.some(tower =>
    towerBehaviorType(tower) === "g" || (tower.unyieldingRatio ?? 0) > 0 || tower.hp <= 0 || amplifierIsOrphaned(tower)
  )) return false;
  settlingHealth.add(runtime.towers);
  let removed = false;
  try {
    // Losing one aura can kill another source. Resolve the whole cascade before returning.
    while (true) {
      syncUnyieldingAuras(runtime.towers);
      const defeated = new Set<Tower>();
      for (const tower of runtime.towers) {
        if (tower.inPlay && amplifierIsOrphaned(tower)) { tower.hp = 0; defeated.add(tower); }
        if (tower.inPlay && towerHealthDepleted(tower)) {
          for (const member of tower.healthPool?.members ?? [tower]) defeated.add(member);
        }
        runtime.presentation.towerHealth(tower);
      }
      if (defeated.size === 0) break;
      removed = true;
      for (const tower of defeated) removeTower(runtime, tower);
    }
  } finally {
    settlingHealth.delete(runtime.towers);
  }
  return removed;
}

export function damageTower(runtime: UnitLifecycleRuntime, tower: Tower, damage: number, damageType: DamageType, sourceTower?: Tower) {
  if (!tower.inPlay || tower.type === "^") {
    return;
  }

  tower = towerDamageReceiver(tower);
  const stats = towerFinalStats(tower);
  let mitigatedDamage = calculateDamage(damage, damageType, stats.armor, stats.magicResistance);
  if (damageType === "physical" && tower.wordPhysicalReduction) {
    const blocking = runtime.enemies.some(enemy => {
      if (!enemy.inPlay || enemy.hp <= 0) return false;
      const blocker = getBlockingTowerFromOccupied(runtime.occupied, enemy);
      return blocker && towerDamageReceiver(blocker) === tower;
    });
    mitigatedDamage *= 1 - (blocking ? tower.wordPhysicalReduction.blocking : tower.wordPhysicalReduction.idle);
  }
  const actualDamage = damageType !== "true"
    ? runtime.absorbTowerDamage?.(tower, mitigatedDamage, damageType) ?? mitigatedDamage : mitigatedDamage;
  changeTowerHealth(tower, -actualDamage, runtime.presentation.towerHealth);
  const defeated = towerHealthDepleted(tower) ? [...(tower.healthPool?.members ?? [tower])] : undefined;
  runtime.onTowerDamaged(tower);
  if (defeated) {
    for (const member of defeated) removeTower(runtime, member);
  }
  applyWordOnHit(runtime, tower, damage, actualDamage, damageType, sourceTower);
}

export function damageBoss(
  runtime: UnitLifecycleRuntime,
  damage: number,
  damageType: DamageType,
  targetPart?: CubeBoss,
  sourceTower?: Tower,
  options?: DamageHitOptions
): boolean {
  const root = runtime.getBoss();
  if (!root) {
    return false;
  }

  const damagedPart = targetPart ?? root;
  const boss = bossHealthOwner(root, damagedPart);
  if (!boss || boss.hp <= 0) return false;
  if (damagedPart.invincibleUntil > runtime.battleTime) {
    if (!delSweepActive(damagedPart) && !delLaneSweepInvincible(damagedPart)) {
      runtime.presentation.bossInvincible(damagedPart);
    }
    return false;
  }

  const stats = bossFinalStats(damagedPart, runtime.enemies, boss);
  const actualDamage =
    calculateDamage(damage, damageType, stats.armor, stats.magicResistance) *
    (1 - stats.finalDamageReduction);
  const nextHp = boss.hp - actualDamage;
  if (shouldTriggerIcosahedronFinalLock(runtime, boss, nextHp)) {
    boss.criticalHpTriggered = true;
    boss.pendingCriticalSummon = true;
    boss.hp = 1;
    forEachBossPart(boss, (part) => {
      part.invincibleUntil = runtime.battleTime + ICOSAHEDRON_FINAL_LOCK_DURATION;
    });
    syncBossCopyHp(boss);
    runtime.presentation.bossHit(damagedPart, damageType);
    runtime.presentation.bossInvincible(damagedPart);
    applyWordOnHit(runtime, damagedPart, damage, actualDamage, damageType, sourceTower, options);
    return true;
  }

  if (shouldTriggerTetrahedronCritical(runtime, boss, nextHp)) {
    boss.criticalHpTriggered = true;
    boss.pendingCriticalSummon = true;
    boss.invincibleUntil = runtime.battleTime + TETRAHEDRON_BOSS_INVINCIBLE_DURATION;
    if (isTetrahedronBoss(boss)) applyStatusEffect(boss, "haste", TETRAHEDRON_BOSS_HASTE_DURATION,
      runtime.battleTime, TETRAHEDRON_BOSS_HASTE_MULTIPLIER);
    boss.nextBossHasteTrailAt = runtime.battleTime;
    boss.hp = nextHp <= 0 ? 1 : boss.maxHp * 0.1;
    syncBossCopyHp(boss);
    runtime.presentation.bossHit(damagedPart, damageType);
    runtime.presentation.bossInvincible(damagedPart);
    applyWordOnHit(runtime, damagedPart, damage, actualDamage, damageType, sourceTower, options);
    return true;
  }

  boss.hp = nextHp;
  if (startDelSweep(boss, runtime.battleTime) || startDelLaneSweep(boss, runtime.battleTime)) {
    advanceBossPosition(boss, 0, 0, runtime.battleTime);
    runtime.presentation.bossSweepStarted(boss, runtime.battleTime);
  }
  syncBossCopyHp(boss);
  runtime.presentation.bossHit(damagedPart, damageType);

  if (boss.hp <= 0) {
    boss.hp = 0;
    syncBossCopyHp(boss);
    const defeatedParts = [boss, ...(boss.octahedronCopies ?? [])];
    if (runtime.onBossDefeated?.(boss)) {
      if (boss.hp <= 0) for (const part of defeatedParts) spreadBurningOnDeath(runtime, part);
      applyWordOnHit(runtime, damagedPart, damage, actualDamage, damageType, sourceTower, options);
      return true;
    }
    if (root.independentBosses?.length) {
      const survivors = [root, ...root.independentBosses].filter(other => other !== boss);
      delete root.independentBosses;
      survivors[0].independentBosses = survivors.slice(1);
      runtime.setBoss(survivors[0]);
      runtime.presentation.removeBoss(bossParts(boss), true);
    } else {
      removeBoss(runtime);
      runtime.endLevel();
    }
    for (const part of defeatedParts) spreadBurningOnDeath(runtime, part);
  }
  applyWordOnHit(runtime, damagedPart, damage, actualDamage, damageType, sourceTower, options);
  return true;
}

function syncBossCopyHp(boss: CubeBoss) {
  for (const copy of boss.octahedronCopies ?? []) {
    copy.hp = boss.hp;
    copy.maxHp = boss.maxHp;
  }
}

function shouldTriggerTetrahedronCritical(runtime: UnitLifecycleRuntime, boss: CubeBoss, nextHp: number) {
  const usesCriticalSummon = isTetrahedronBoss(boss) || (isIcosahedronBoss(boss) && runtime.bossPhaseIndex === 1);
  return usesCriticalSummon && !boss.criticalHpTriggered && nextHp <= boss.maxHp * 0.1;
}

function shouldTriggerIcosahedronFinalLock(runtime: UnitLifecycleRuntime, boss: CubeBoss, nextHp: number) {
  return isIcosahedronBoss(boss) && runtime.bossPhaseIndex === 3 && !boss.criticalHpTriggered && nextHp <= 0;
}

export function damageEnemy(
  runtime: UnitLifecycleRuntime,
  enemy: Enemy,
  damage: number,
  damageType: DamageType,
  sourceTower?: Tower,
  options?: DamageHitOptions
): boolean {
  if (!enemy.inPlay) {
    return false;
  }

  if (enemyIsSolarBomb(enemy) && sourceTower) {
    bounceSolarBombFromPoint(enemy, sourceTower.x, sourceTower.y);
    syncPassengerPositionState(enemy);
    runtime.presentation.enemyPosition(enemy);
  }

  if (!options?.periodic && enemyIsHighFlying(enemy)) {
    return false;
  }

  if (solarBombIsDepleted(enemy)) {
    runtime.presentation.enemyInvincible(enemy);
    runtime.presentation.solarBomb(enemy);
    return false;
  }

  if (hasStatusEffect(enemy, "invincible", runtime.battleTime)) {
    runtime.presentation.enemyInvincible(enemy);
    return false;
  }

  const stats = enemyDefenseStats(enemy, runtime.enemies, runtime.battleTime);
  const actualDamage =
    calculateDamage(damage, damageType, stats.armor, stats.magicResistance) *
    solarBombDamageMultiplier(enemy, damageType) *
    (1 - stats.finalDamageReduction);
  if (
    damageType === "physical" &&
    hasStatusEffect(enemy, "frozen", runtime.battleTime) &&
    addFrozenPhysicalDamage(enemy, actualDamage, runtime.battleTime)
  ) {
    syncPassengerPositionState(enemy);
    runtime.presentation.enemyPosition(enemy);
  }
  changeEnemyHealth(enemy, -actualDamage);
  if (updateChevronPhase(enemy)) runtime.presentation.enemyForm(enemy);
  if (enemyIsSolarBomb(enemy) && enemy.hp <= 0) {
    depleteSolarBomb(enemy);
    runtime.presentation.solarBomb(enemy);
    syncPassengerPositionState(enemy);
    runtime.presentation.enemyPosition(enemy);
    applyWordOnHit(runtime, enemy, damage, actualDamage, damageType, sourceTower, options);
    return true;
  }

  runtime.presentation.solarBomb(enemy);
  const affected = enemy.healthPool?.members ?? [enemy];
  for (const member of affected) runtime.presentation.enemyScale(member);

  if (enemy.hp <= 0) {
    // Snapshot before removals detach members and destroy the shared pool.
    for (const member of [...affected]) {
      if (!member.inPlay) continue;
      const waveTracker = runtime.getWaveTracker();
      if (waveTracker?.number === member.waveNumber) {
        waveTracker.defeatedWeight += member.weight;
      }
      runtime.onEnemyDefeated();
      releaseParenthesisPassengers(member, runtime.enemies, runtime.battleTime, runtime.presentation);
      releaseBurrowCargo(runtime, member);
      spawnSplitEnemies(runtime.spawnEnemy, member, runtime.battleTime, runtime.finalDamageReduction);
      removeEnemy(runtime, member, true);
    }
  }
  applyWordOnHit(runtime, enemy, damage, actualDamage, damageType, sourceTower, options);
  return true;
}

type BurningUnit = Tower | Enemy | CubeBoss;

function burningUnitAlive(runtime: UnitLifecycleRuntime, unit: BurningUnit) {
  if ("rank" in unit) return unit.hp > 0 && !!runtime.getBoss() && !!bossHealthOwner(runtime.getBoss()!, unit);
  if ("kind" in unit) return unit.inPlay && unit.hp > 0;
  return unit.inPlay && !unit.nullified && !towerHealthDepleted(unit);
}

function damageBurningUnit(runtime: UnitLifecycleRuntime, unit: BurningUnit, strength: number) {
  if (!burningUnitAlive(runtime, unit)) return false;
  if ("rank" in unit) damageBoss(runtime, strength, "magic", unit);
  else if ("kind" in unit) damageEnemy(runtime, unit, strength, "magic", undefined, { periodic: true });
  else damageTower(runtime, unit, strength, "magic");
  return burningUnitAlive(runtime, unit);
}

export function applyBurning(runtime: UnitLifecycleRuntime, unit: BurningUnit, strength: number, duration: number) {
  if (!burningUnitAlive(runtime, unit) || !addBurningState(unit, strength, duration, runtime.battleTime)) return;
  if ("kind" in unit && !("rank" in unit)) invalidateEnemyStatus(unit);
  damageBurningUnit(runtime, unit, strength);
}

function applyWordOnHit(runtime: UnitLifecycleRuntime, unit: BurningUnit, rawDamage: number,
  actualDamage: number, damageType: DamageType, source?: Tower, options?: DamageHitOptions) {
  if (!source || source.nullified || actualDamage <= 0) return;
  if (options?.singleTarget && source.wordChainOnHit && "kind" in unit) {
    applyChainHit(runtime, unit, rawDamage * source.wordChainOnHit, damageType, source);
  }
  if (!burningUnitAlive(runtime, unit)) return;
  if (source.wordStasisOnHit && "kind" in unit && !("rank" in unit)) {
    applyStatusEffect(unit, "stasis", source.wordStasisOnHit, runtime.battleTime);
  }
  if (source.wordBurning) {
    applyBurning(runtime, unit, rawDamage * source.wordBurning.ratio, source.wordBurning.duration);
  }
}

function applyChainHit(runtime: UnitLifecycleRuntime, origin: Enemy | CubeBoss, damage: number,
  damageType: DamageType, source: Tower) {
  let nearest: Enemy | CubeBoss | undefined;
  let distance = Infinity;
  const consider = (target: Enemy | CubeBoss) => {
    if (target === origin || !burningUnitAlive(runtime, target)) return;
    if (!("rank" in target) && (enemyIsBurrowed(target) || enemyIsHighFlying(target) || target.parenthesisCarrier)) return;
    const next = (target.x - origin.x) ** 2 + (target.y - origin.y) ** 2;
    if (next < distance) { distance = next; nearest = target; }
  };
  for (const enemy of runtime.enemies) consider(enemy);
  forEachBossPart(runtime.getBoss(), consider);
  if (!nearest) return;
  runtime.presentation.chainHit?.(origin.x, origin.y, nearest.x, nearest.y, damageType);
  // The bounce keeps its source, but is not a fresh single-target attack.
  if ("rank" in nearest) damageBoss(runtime, damage, damageType, nearest, source);
  else damageEnemy(runtime, nearest, damage, damageType, source);
}

export function updateBurningEffects(runtime: UnitLifecycleRuntime) {
  const update = (unit: BurningUnit) => {
    if (burningUnitAlive(runtime, unit) && unit.statusEffects.some(effect => effect.name === "burning")) advanceBurningState(unit, runtime.battleTime,
      strength => damageBurningUnit(runtime, unit, strength));
  };
  forEachSnapshot(runtime.towers, update);
  forEachSnapshot(runtime.enemies, update);
  for (const part of bossParts(runtime.getBoss())) update(part);
}

interface BurningSpread { x: number; y: number; burns: ReturnType<typeof remainingBurns> }
const burningSpreads = new WeakMap<UnitLifecycleRuntime, BurningSpread[]>();

function spreadBurningOnDeath(runtime: UnitLifecycleRuntime, source: BurningUnit) {
  const burns = remainingBurns(source, runtime.battleTime);
  if (!burns.length) return;
  // Consume the departing unit's burns exactly once, including shared-health death cascades.
  source.statusEffects = source.statusEffects.filter(effect => effect.name !== "burning");
  const entry = { x: source.x, y: source.y, burns };
  const pending = burningSpreads.get(runtime);
  if (pending) { pending.push(entry); return; }
  const queue = [entry];
  burningSpreads.set(runtime, queue);
  try {
    for (let index = 0; index < queue.length; index++) {
      const spread = queue[index], radius = BURNING_SPREAD_RADIUS * CELL_WIDTH;
      runtime.presentation.burningSpread?.(spread.x, spread.y, radius);
      const targets: BurningUnit[] = [];
      const collect = (unit: BurningUnit) => {
        if (burningUnitAlive(runtime, unit) && (unit.x - spread.x) ** 2 + (unit.y - spread.y) ** 2 <= radius ** 2) targets.push(unit);
      };
      runtime.towers.forEach(collect); runtime.enemies.forEach(collect);
      forEachBossPart(runtime.getBoss(), collect);
      if (!targets.length) continue;
      // Attach every layer before immediate ticks, so lethal propagation carries the whole share.
      for (const target of targets) {
        for (const burn of spread.burns) addBurningState(target, burn.strength / targets.length, burn.duration, runtime.battleTime);
        if ("kind" in target && !("rank" in target)) invalidateEnemyStatus(target);
      }
      for (const target of targets) for (const burn of spread.burns) {
        if (!damageBurningUnit(runtime, target, burn.strength / targets.length)) break;
      }
    }
  } finally { burningSpreads.delete(runtime); }
}

export function removeBoss(runtime: UnitLifecycleRuntime, animate = true) {
  const boss = runtime.getBoss();
  if (!boss) {
    return;
  }

  const parts = bossParts(boss);
  runtime.setBoss(null);
  runtime.presentation.removeBoss(parts, animate);
}

export function removeEnemy(runtime: UnitLifecycleRuntime, enemy: Enemy, animate: boolean) {
  const died = enemy.inPlay && enemy.hp <= 0;
  detachEnemyHealth(enemy);
  enemy.inPlay = false;
  removeEnemyFromField(runtime.enemies, enemy);
  destroyContainedEnemies(enemy, cargo => runtime.presentation.removeEnemy(cargo, false));
  runtime.presentation.removeEnemy(enemy, animate);
  if (died) spreadBurningOnDeath(runtime, enemy);
}

export function removeTower(runtime: UnitLifecycleRuntime, tower: Tower) {
  if (!tower.inPlay) {
    return;
  }
  const died = towerHealthDepleted(tower);

  if (towerBehaviorType(tower) === "T") {
    if (!runtime.onDetonation?.(tower)) detonateSlowAuraTower(runtime, tower);
  }

  const index = runtime.towers.indexOf(tower);
  if (index !== -1) runtime.towers.splice(index, 1);
  tower.inPlay = false;
  delete tower.parenthesisGuard; delete tower.parenthesisInner;
  syncTowerOccupancy(runtime.towers, runtime.occupied);
  if (!tower.transient && runtime.occupied.get(gridCellKey(tower.lane, tower.column)) === tower) {
    runtime.occupied.delete(gridCellKey(tower.lane, tower.column));
  }
  if (tower.type === "&") syncTowerTopology(runtime.towers);
  syncTowerHealthNetworks(runtime.towers, runtime.presentation.towerHealth);
  runtime.onTowerRemoved?.(tower);
  settleTowerHealth(runtime);
  runtime.presentation.removeTower(tower);
  if (died) spreadBurningOnDeath(runtime, tower);
}

export function detonateSlowAuraTower(runtime: UnitLifecycleRuntime, tower: Tower) {
  runtime.presentation.slowAuraPulse(tower);
  clearProjectilesInSlowAura(runtime, runtime.projectiles, tower);
  clearProjectilesInSlowAura(runtime, runtime.enemyProjectiles, tower);
  clearProjectilesInSlowAura(runtime, runtime.mortarProjectiles, tower);
}

function clearProjectilesInSlowAura<T extends { x: number; y: number }>(
  runtime: UnitLifecycleRuntime,
  projectiles: T[],
  tower: Tower
) {
  let writeIndex = 0;
  for (let readIndex = 0; readIndex < projectiles.length; readIndex += 1) {
    const projectile = projectiles[readIndex];
    if (isPointInSlowAura(tower, projectile.x, projectile.y)) {
      runtime.presentation.removeProjectile(projectile);
      continue;
    }

    projectiles[writeIndex] = projectile;
    writeIndex += 1;
  }
  projectiles.length = writeIndex;
}
