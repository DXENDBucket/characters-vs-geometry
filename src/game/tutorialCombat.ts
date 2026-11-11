import { BOARD_X, CELL_WIDTH } from "../config";
import { getCardDefinition } from "../registry/cardDefinitions";
import { getEnemyDefinition } from "../registry/enemies";
import { attackIntervalMs } from "./attackSpeed";
import type { BattleRuntime } from "./battleRuntime";
import type { TutorialCombatRow } from "./damageTutorialLessons";
import { applyTowerUpgradeStats, upgradeTowerLevel } from "./towerUpgradeRules";
import { towerFinalStats } from "./unitStatRules";

export const DEMO_TOWER_COLUMN = 2;
export const DEMO_TARGET_COLUMN = 7;

// Training changes positioning and timing only; attacks use the regular combat systems.
export class TutorialCombatDemonstration {
  constructor(private readonly runtime: BattleRuntime) {}

  prepare(rows: readonly TutorialCombatRow[]) {
    const { world, session, factories, lifecycle, projectiles } = this.runtime;
    session.actions.restore([]);
    for (const tower of [...world.towers]) this.runtime.removeTower(tower);
    for (const enemy of world.enemies) {
      enemy.inPlay = false;
      lifecycle.presentation.removeEnemy(enemy, false);
    }
    world.enemies.length = 0;
    for (const roster of [world.projectiles, world.enemyProjectiles, world.mortarProjectiles]) {
      for (const projectile of roster) projectiles.presentation.remove(projectile);
      roster.length = 0;
    }
    for (const row of rows) {
      const definition = getCardDefinition(row.card);
      const tower = world.entityIds.identify("tower", factories.tower(definition, row.lane, row.card === "F" ? 5 : DEMO_TOWER_COLUMN,
        world.battleTime, world.nextTowerOrder()));
      if (session.policy.towerAccess === "owner") tower.ownerId = session.participants[0].id;
      const upgrades = upgradeTowerLevel(tower, row.level - 1, this.runtime.deployment.presentation);
      applyTowerUpgradeStats(tower, definition, upgrades, world.battleTime, this.runtime.deployment.presentation);
      tower.lastFire = Infinity;
      world.towers.push(tower);
      this.runtime.spawnEnemy({ kind: row.enemy, lane: row.lane, waveNumber: 1, time: world.battleTime,
        x: BOARD_X + (DEMO_TARGET_COLUMN + .5) * CELL_WIDTH,
        waveWeight: getEnemyDefinition(row.enemy).weight, finalDamageReduction: 0 });
      const enemy = world.enemies[world.enemies.length - 1];
      enemy.baseStats.speed = enemy.finalStats.speed = enemy.speed = 0;
      enemy.attackAt = Number.MAX_SAFE_INTEGER;
    }
    this.runtime.board.refresh();
    this.runtime.observers.placement?.();
  }

  start(rows: readonly TutorialCombatRow[]) {
    for (const tower of [...this.runtime.world.towers]) {
      const row = rows.find(row => row.lane === tower.lane && row.card === tower.type);
      if (row?.trueDamage) this.runtime.targetedEffects.imitate("t", tower, 1);
      if (tower.type === "F") this.runtime.triggerShockTower(tower);
      else tower.lastFire = this.runtime.world.battleTime - attackIntervalMs(towerFinalStats(tower).attackSpeed);
    }
  }

  stop() {
    for (const tower of this.runtime.world.towers) tower.lastFire = Infinity;
  }
}
