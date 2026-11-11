import type { TowerHealthPool as HealthPool } from "../types";
import type { TowerState as Tower } from "./towerState";
import { towerCell } from "./towerTopology";
import { CELL_WIDTH, CELL_HEIGHT } from "../config";

type TowerHealthPool = HealthPool<Tower>;
export type TowerHealthObserver = (tower: Tower) => void;

function ratio(hp: number, maxHp: number) {
  return maxHp > 0 ? Math.min(1, hp / maxHp) : 0;
}

export function towerMinimumHealth(tower: Tower) {
  const pool = tower.healthPool;
  if (pool) {
    return -pool.members.reduce((sum, member) =>
      sum + member.baseStats.maxHp * (member.unyieldingRatio ?? 0), 0
    ) / pool.linkCount;
  }
  return -tower.baseStats.maxHp * (tower.unyieldingRatio ?? 0);
}

export function towerHealthDepleted(tower: Tower) {
  return (tower.healthPool?.hp ?? tower.hp) <= towerMinimumHealth(tower);
}


function syncPool(pool: TowerHealthPool, changed?: TowerHealthObserver) {
  const fraction = ratio(pool.hp, pool.maxHp);
  for (const member of pool.members) {
    member.hp = member.finalStats.maxHp * fraction;
    changed?.(member);
  }
}

export function changeTowerHealth(tower: Tower, amount: number, changed?: TowerHealthObserver) {
  if (amount > 0) amount *= Math.max(0, 1 + (tower.wordHealingReceivedBonus ?? 0));
  const pool = tower.healthPool;
  if (pool) {
    const before = pool.hp;
    pool.hp = Math.max(Math.min(pool.hp, towerMinimumHealth(tower)), Math.min(pool.maxHp, pool.hp + amount));
    syncPool(pool, changed);
    return pool.hp - before;
  }
  const before = tower.hp;
  tower.hp = Math.max(Math.min(tower.hp, towerMinimumHealth(tower)), Math.min(tower.finalStats.maxHp, tower.hp + amount));
  changed?.(tower);
  return tower.hp - before;
}

export function healTowerWithOverflow(tower: Tower, amount: number, towers: readonly Tower[],
  presentation: { health: TowerHealthObserver; heal(x: number, y: number): void }) {
  if (amount <= 0 || !tower.inPlay || tower.nullified || towerHealthDepleted(tower)) return 0;
  const healed = changeTowerHealth(tower, amount, presentation.health);
  if (healed > 0) presentation.heal(tower.x, tower.y);
  const overflow = amount * Math.max(0, 1 + (tower.wordHealingReceivedBonus ?? 0)) - healed;
  if (!tower.wordOverhealTransfer || overflow <= 0) return healed;
  const origin = towerCell(tower);
  let nearest: Tower | undefined, distance = Infinity;
  for (const target of towers) {
    if (target === tower || !target.inPlay || target.transient || target.nullified || towerHealthDepleted(target) ||
      tower.healthPool && target.healthPool === tower.healthPool ||
      (target.healthPool?.hp ?? target.hp) >= (target.healthPool?.maxHp ?? target.finalStats.maxHp)) continue;
    const cell = towerCell(target);
    const next = ((cell.column - origin.column) * CELL_WIDTH) ** 2 + ((cell.lane - origin.lane) * CELL_HEIGHT) ** 2;
    if (next < distance) { nearest = target; distance = next; }
  }
  if (!nearest) return healed;
  // Use the primitive health change, not this action: secondary overflow cannot propagate.
  const transferred = changeTowerHealth(nearest, overflow, presentation.health);
  if (transferred > 0) presentation.heal(nearest.x, nearest.y);
  return healed + transferred;
}

export function syncTowerHealthCapacity(tower: Tower, previousMaxHp: number, healIncrease: boolean, changed?: TowerHealthObserver) {
  const pool = tower.healthPool;
  const delta = tower.finalStats.maxHp - previousMaxHp;
  if (pool) {
    if (delta === 0) return;
    pool.maxHp += delta / pool.linkCount;
    pool.hp = Math.min(pool.maxHp, pool.hp + (healIncrease ? Math.max(0, delta) / pool.linkCount : 0));
    syncPool(pool, changed);
  } else {
    tower.hp = Math.min(tower.finalStats.maxHp, tower.hp + (healIncrease ? Math.max(0, delta) : 0));
  }
}

// Percentage capacity effects preserve health, including shared pools and negative HP.
// Apply their delta separately so ordinary upgrade healing keeps its existing rules.
export function scaleTowerHealthCapacity(tower: Tower, multiplier: number) {
  if (multiplier === 1) return;
  const previousMaxHp = tower.finalStats.maxHp;
  tower.maxHp = tower.finalStats.maxHp = previousMaxHp * multiplier;
  const pool = tower.healthPool;
  if (pool) {
    const fraction = ratio(pool.hp, pool.maxHp);
    pool.maxHp += (tower.maxHp - previousMaxHp) / pool.linkCount;
    pool.hp = pool.maxHp * fraction;
    syncPool(pool);
  } else {
    tower.hp *= multiplier;
  }
}

// Rebuild only after topology changes. Old pools remain snapshots until every
// new component is calculated, so a split cannot influence a later merge.
export function syncTowerHealthNetworks(towers: Tower[], changed?: TowerHealthObserver) {
  if (!towers.some(tower => tower.healthPool || (tower.inPlay && tower.type === "u"))) return;
  const active = towers.filter(tower => tower.inPlay && !tower.transient && tower.type !== "^");
  const cells = new Map<string, Tower[]>();
  for (const tower of active) {
    const cell = towerCell(tower), key = `${cell.lane}:${cell.column}`;
    const members = cells.get(key) ?? []; members.push(tower); cells.set(key, members);
  }
  const edges = new Map<Tower, Tower[]>();
  const add = (a: Tower, b: Tower) => {
    const neighbors = edges.get(a) ?? [];
    neighbors.push(b);
    edges.set(a, neighbors);
  };
  for (const tower of active) {
    if (tower.type !== "u") continue;
    if (!edges.has(tower)) edges.set(tower, []);
    const cell = towerCell(tower);
    for (const [dl, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      for (const neighbor of cells.get(`${cell.lane + dl}:${cell.column + dc}`) ?? []) {
        add(tower, neighbor);
        add(neighbor, tower);
      }
    }
  }

  const seen = new Set<Tower>();
  const nextPools: TowerHealthPool[] = [];
  for (const start of edges.keys()) {
    if (seen.has(start)) continue;
    const members: Tower[] = [];
    const pending = [start];
    seen.add(start);
    while (pending.length) {
      const member = pending.pop()!;
      members.push(member);
      for (const neighbor of edges.get(member) ?? []) {
        if (!seen.has(neighbor)) {
          seen.add(neighbor);
          pending.push(neighbor);
        }
      }
    }
    const oldPools = new Set(members.flatMap(member => member.healthPool ? [member.healthPool] : []));
    let previousHp = 0;
    let previousMax = 0;
    if (oldPools.size) {
      for (const pool of oldPools) {
        previousHp += pool.hp;
        previousMax += pool.maxHp;
      }
    } else {
      for (const member of members) {
        previousHp += member.hp;
        previousMax += member.finalStats.maxHp;
      }
    }
    const linkCount = members.filter(member => member.type === "u").length;
    const maxHp = members.reduce((sum, member) => sum + member.finalStats.maxHp, 0) / linkCount;
    nextPools.push({ members, maxHp, hp: maxHp * ratio(previousHp, previousMax), linkCount });
  }

  const oldPools = new Set(towers.flatMap(tower => tower.healthPool ? [tower.healthPool] : []));
  for (const pool of oldPools) {
    syncPool(pool, changed);
    for (const member of pool.members) member.healthPool = undefined;
  }
  for (const pool of nextPools) {
    for (const member of pool.members) member.healthPool = pool;
    syncPool(pool, changed);
  }
}
