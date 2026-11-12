import type { MessageKey } from "../localization/catalogs";
import type { RangeDefinition } from "../rangeGeometry";
import type { EnemyFamily } from "../types";
import { INCITEMENT } from "./incitement";

export interface EnemySkillData {
  family: EnemyFamily;
  nameKey: MessageKey;
  initialSp: number;
  initialSpPerRank?: number;
  maxSp: number;
  cost: number;
  regen: number;
  regenPerRank?: number;
  duration: number;
  pauseWhileActive: boolean;
  range: RangeDefinition;
}

const armorRange = { shape: { kind: "circle", radius: 1.4 } } as const;
export const ENEMY_AURAS = {
  armor: {
    families: ["hexagon"], range: armorRange,
    base: 50, perRank: 30
  },
  resistance: {
    families: ["hexSpellBulwark"], range: { shape: { kind: "row", halfHeight: 0.5 } },
    base: 40, perRank: 10
  },
  advance: {
    families: ["chargingHexagon", "heart"],
    range: { shape: { kind: "lane", start: 1 }, labelKey: "enemies.sameLaneToTheRightAwayFrom" },
    speedMultiplier: 1.5
  }
} as const satisfies Record<string, { families: readonly EnemyFamily[]; range: RangeDefinition } &
  ({ base: number; perRank: number } | { speedMultiplier: number })>;

export const ENEMY_SKILLS = {
  heal: {
    family: "hexagon", nameKey: "skill.enemy.heal.name",
    initialSp: 0, maxSp: 20, cost: 20, regen: 1, duration: 0, pauseWhileActive: false,
    range: armorRange, healRatio: 0.3
  },
  wings: {
    family: "angelPentagon", nameKey: "skill.enemy.wings.name",
    initialSp: 0, initialSpPerRank: 2, maxSp: 15, cost: 15, regen: 1, regenPerRank: 0.2,
    duration: 3_000, pauseWhileActive: true,
    range: { shape: { kind: "rectangle", halfWidth: 1.5, halfHeight: 1.5 } }, speedMultiplier: 2
  },
  ascension: {
    family: "archangelHeptagon", nameKey: "skill.enemy.ascension.name",
    initialSp: 10, maxSp: 15, cost: 15, regen: 1, duration: 6_000, pauseWhileActive: true,
    range: { shape: { kind: "circle", radius: 2.5 } }, speedMultiplier: 2
  },
  lead: {
    family: "heart", nameKey: "skill.enemy.lead.name",
    initialSp: 0, maxSp: 5, cost: 5, regen: 1, duration: 0, pauseWhileActive: false,
    range: { shape: { kind: "grid", left: 0, right: 4, top: -1, bottom: 1 }, labelKey: "enemies.ownColumnAndFourToTheRight" }
  },
  incitement: {
    family: "dollar", nameKey: "skill.enemy.incitement.name",
    initialSp: INCITEMENT.initialSp, maxSp: INCITEMENT.maxSp, cost: INCITEMENT.cost, regen: INCITEMENT.regen,
    duration: 0, pauseWhileActive: false, range: { shape: { kind: "global" } }
  },
  support: {
    family: "plus", nameKey: "skill.enemy.support.name",
    initialSp: 0, maxSp: 15, cost: 15, regen: 1, duration: 0, pauseWhileActive: false,
    range: { shape: { kind: "global" } }, healRatio: 0.35
  }
} as const satisfies Record<string, EnemySkillData & {
  healRatio?: number; speedMultiplier?: number;
}>;

export type EnemySkillId = keyof typeof ENEMY_SKILLS;
export const ENEMY_SKILL_IDS = Object.keys(ENEMY_SKILLS) as readonly EnemySkillId[];
export const ARCHANGEL_ENTRY = { highFlightDuration: 3_000, speedMultiplier: 2.5 } as const;

const supportFamilies = new Set<EnemyFamily>(Object.values(ENEMY_AURAS).flatMap(aura => [...aura.families]));
export function enemyFamilyProvidesSupport(family: EnemyFamily) {
  return supportFamilies.has(family);
}
