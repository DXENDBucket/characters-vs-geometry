import type { MessageKey } from "../localization/catalogs";
import type { RangeDefinition } from "../rangeGeometry";
import type { CardId } from "../types";

export interface TowerSkillData {
  stateKey: string;
  nameKey: MessageKey;
  initialSp: number;
  maxSp: number;
  maxCharges?: number;
  cost: number;
  regen: number;
  regenPerLevel?: number;
  duration: number;
  pauseWhileActive: boolean;
  recovery: "wholeTick" | "elapsed";
  resetOnUpgrade: "none" | "charge" | "chargeAndActive";
  activation: "manual" | "automatic";
  requiresTarget?: boolean;
  supportsGroup?: boolean;
  range: RangeDefinition;
}

const mortarVolley = { shotCount: 3, shotInterval: 500 };

export const FIRE_RING_CONFIG = {
  duration: 9_000, phaseDuration: 3_000, radius: 2.5, burnDuration: 5_000, hitInterval: 750
} as const;

// Durations are battle milliseconds. State keys also identify skills in saved battles.
export const TOWER_SKILLS = {
  "y": {
    stateKey: "fireRing", nameKey: "skill.tower.fireRing.name",
    initialSp: 0, maxSp: 5, maxCharges: 7, cost: 5, regen: 1, duration: FIRE_RING_CONFIG.duration,
    pauseWhileActive: false, recovery: "wholeTick", resetOnUpgrade: "charge", activation: "manual",
    range: { shape: { kind: "circle", radius: FIRE_RING_CONFIG.radius } }
  },
  w: {
    stateKey: "airPatrol", nameKey: "skill.tower.airPatrol.name",
    initialSp: 8, maxSp: 10, maxCharges: 2, cost: 10, regen: 1, duration: 10_000,
    pauseWhileActive: true, recovery: "wholeTick", resetOnUpgrade: "chargeAndActive", activation: "manual",
    range: { shape: { kind: "cells", cells: [[0, 0]] }, labelKey: "ranges.self" }
  },
  o: {
    stateKey: "orientation", nameKey: "skill.tower.orientation.name",
    initialSp: 0, maxSp: 10, cost: 10, regen: 1, duration: 6_000,
    pauseWhileActive: true, recovery: "elapsed", resetOnUpgrade: "chargeAndActive", activation: "manual",
    range: { shape: { kind: "grid", left: -2, right: 2, top: -2, bottom: 2, cutCorners: true } }
  },
  j: {
    stateKey: "gathering", nameKey: "skill.tower.gathering.name",
    initialSp: 0, maxSp: 10, cost: 10, regen: 1, duration: 10_000,
    pauseWhileActive: true, recovery: "elapsed", resetOnUpgrade: "chargeAndActive", activation: "manual",
    range: { shape: { kind: "cells", cells: [[0, -1], [0, 1]] }, labelKey: "towers.sameColumnInAdjacentLanes" }
  },
  c: {
    stateKey: "clock", nameKey: "skill.tower.clock.name",
    initialSp: 0, maxSp: 20, cost: 20, regen: 1, duration: 10_000,
    pauseWhileActive: true, recovery: "wholeTick", resetOnUpgrade: "chargeAndActive", activation: "manual", supportsGroup: true,
    range: { shape: { kind: "nonSpatial" }, labelKey: "towers.eligibleCardSlotsNoDistanceLimit" }
  },
  h: {
    stateKey: "guardian", nameKey: "skill.tower.guardian.name",
    initialSp: 0, maxSp: 20, cost: 20, regen: 1, duration: 0,
    pauseWhileActive: false, recovery: "wholeTick", resetOnUpgrade: "none", activation: "automatic",
    healRatio: 0.4,
    range: { shape: { kind: "grid", left: -1, right: 1, top: -1, bottom: 1 } }
  },
  S: {
    stateKey: "spellMortar", nameKey: "skill.tower.spellMortar.name",
    initialSp: 0, maxSp: 30, cost: 30, regen: 1,
    duration: (mortarVolley.shotCount - 1) * mortarVolley.shotInterval, ...mortarVolley,
    pauseWhileActive: true, recovery: "wholeTick", resetOnUpgrade: "chargeAndActive", activation: "manual", supportsGroup: true, requiresTarget: true,
    range: { shape: { kind: "global" } },
    impact: { shape: { kind: "rectangle", halfWidth: 1.5, halfHeight: 1.5 }, origin: "impact" }
  },
  "#": {
    stateKey: "push", nameKey: "skill.tower.push.name",
    initialSp: 0, maxSp: 30, cost: 30, regen: 1, regenPerLevel: 0.5, duration: 500,
    pauseWhileActive: false, recovery: "wholeTick", resetOnUpgrade: "charge", activation: "manual", requiresTarget: true,
    range: { shape: { kind: "cells", cells: [[-1, 0], [1, 0], [0, -1], [0, 1]] }, labelKey: "ranges.fourAdjacentCells" }
  }
} satisfies Partial<Record<CardId, TowerSkillData & { healRatio?: number; shotCount?: number; shotInterval?: number; impact?: RangeDefinition }>>;

export type TowerSkillCardId = keyof typeof TOWER_SKILLS;
export const TOWER_SKILL_CARD_IDS = Object.keys(TOWER_SKILLS) as TowerSkillCardId[];

export function towerSkillData(id: CardId): TowerSkillData | undefined {
  return (TOWER_SKILLS as Partial<Record<CardId, TowerSkillData>>)[id];
}
