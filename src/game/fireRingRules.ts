import { CELL_WIDTH } from "../config";
import { FIRE_RING_CONFIG } from "../data/towerAbilities";
import * as battleMath from "./battleMath";
import type { TowerState } from "./towerState";
import type { EnemyState } from "./enemyState";
import type { BossState } from "./bossState";
import { enemyIsBurrowed, enemyIsHighFlying } from "./enemyCombatRules";
import { bossPartDistanceSqToPoint, forEachBossAreaHit } from "./unitGeometry";
import { hasStatusEffect } from "./statusEffects";
import { enemyIsBossCompanion } from "../registry/enemies";
import { forEachSnapshot } from "./iteration";

export const FIRE_RING_DURATION = FIRE_RING_CONFIG.duration;
export const FIRE_RING_HIT_INTERVAL = FIRE_RING_CONFIG.hitInterval;
export const FIRE_RING_BURN_DURATION = FIRE_RING_CONFIG.burnDuration;
export const FIRE_BALL_RADIUS = 9;

export interface FireRingState {
  startedAt: number;
  count: number;
  strength: number;
  nextHits: Array<Record<string, number>>;
}

export function fireRingPoint(ring: FireRingState, index: number, time: number) {
  const age = Math.max(0, time - ring.startedAt);
  const radius = FIRE_RING_CONFIG.radius * CELL_WIDTH * Math.max(0, Math.min(1,
    age / FIRE_RING_CONFIG.phaseDuration, (FIRE_RING_DURATION - age) / FIRE_RING_CONFIG.phaseDuration));
  const angle = age / 1000 * Math.PI + index * Math.PI * 2 / ring.count;
  return { x: battleMath.cos(angle) * radius, y: battleMath.sin(angle) * radius };
}

export function updateFireRing(tower: TowerState, time: number, enemies: EnemyState[], boss: BossState | null,
  burn: (target: EnemyState | BossState, strength: number, duration: number) => void) {
  const ring = tower.fireRing;
  if (!ring) return;
  if (!tower.inPlay || time >= ring.startedAt + FIRE_RING_DURATION) { delete tower.fireRing; return; }
  if (tower.nullified) return;
  for (let index = 0; index < ring.count; index++) {
    const point = fireRingPoint(ring, index, time), x = tower.x + point.x, y = tower.y + point.y;
    const cooldowns = ring.nextHits[index];
    for (const id of Object.keys(cooldowns)) if (cooldowns[id] <= time) delete cooldowns[id];
    const hit = (target: EnemyState | BossState) => {
      if (!target.entityId || (cooldowns[target.entityId] ?? 0) > time) return;
      cooldowns[target.entityId] = time + FIRE_RING_HIT_INTERVAL;
      burn(target, ring.strength, FIRE_RING_BURN_DURATION);
    };
    forEachSnapshot(enemies, enemy => {
      if (!enemy.inPlay || enemy.hp <= 0 || enemy.parenthesisCarrier || enemyIsBurrowed(enemy) || enemyIsHighFlying(enemy) ||
          enemy.solarBombDepleted || hasStatusEffect(enemy, "invincible", time)) return;
      const radius = FIRE_BALL_RADIUS + (enemyIsBossCompanion(enemy.kind) ? CELL_WIDTH * .475 : 22);
      if ((enemy.x - x) ** 2 + (enemy.y - y) ** 2 <= radius ** 2) hit(enemy);
    });
    forEachBossAreaHit(boss, part => part.hp > 0 && part.invincibleUntil <= time &&
      bossPartDistanceSqToPoint(part, x, y) <= FIRE_BALL_RADIUS ** 2, hit);
  }
}
