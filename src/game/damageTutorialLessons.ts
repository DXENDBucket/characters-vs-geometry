import type { CardId, EnemyKind } from "../types";
import { getCardDefinition } from "../registry/cardDefinitions";
import { getEnemyDefinition } from "../registry/enemies";
import { createTowerState } from "./towerState";
import { towerAttackAmount } from "./unitStatRules";
import { calculateDamage } from "./damage";

export interface TutorialCombatRow {
  card: CardId;
  level: number;
  enemy: EnemyKind;
  lane: number;
  trueDamage?: boolean;
}
export interface DamageLesson {
  id: string;
  rows: readonly TutorialCombatRow[];
}

export const DAMAGE_DEMONSTRATION_MS = 6_000;
export const DAMAGE_TUTORIAL_LOADOUT: CardId[] = ["A", "I"];
export const damageLessons: readonly DamageLesson[] = [
  { id: "physical", rows: [{ card: "A", level: 1, enemy: "circle", lane: 3 }] },
  { id: "floor", rows: [{ card: "A", level: 1, enemy: "square3", lane: 3 }] },
  { id: "magic", rows: [
    { card: "A", level: 5, enemy: "square", lane: 1 },
    { card: "I", level: 5, enemy: "square", lane: 5 }
  ] },
  { id: "resistance", rows: [
    { card: "A", level: 1, enemy: "trapezoid", lane: 1 },
    { card: "I", level: 1, enemy: "trapezoid", lane: 5 }
  ] },
  { id: "true", rows: [{ card: "A", level: 1, enemy: "trapezoid", lane: 3, trueDamage: true }] },
  { id: "hits", rows: [{ card: "F", level: 1, enemy: "square3", lane: 3 }] }
];

export function damageRowResult(row: TutorialCombatRow) {
  const definition = getCardDefinition(row.card), enemy = getEnemyDefinition(row.enemy);
  const tower = createTowerState(definition, row.lane, 2, 0, 0);
  tower.level = row.level;
  const raw = towerAttackAmount(tower, definition);
  const type = row.trueDamage ? "true" : definition.damageType ?? "physical";
  const perHit = calculateDamage(raw, type, enemy.armor, enemy.magicResistance);
  return { raw, perHit, type, armor: enemy.armor, resistance: enemy.magicResistance, maxHp: enemy.hp };
}
