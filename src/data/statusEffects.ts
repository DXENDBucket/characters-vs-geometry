import type { StatusEffectName } from "../types";

export interface StatusEffectDefinition {
  speed: number;
  attack?: number;
  armor?: number;
  reapplication?: "refresh" | "stack";
  attackStacking?: "add" | "strongest";
}

export const statusEffectDefinitions: Record<StatusEffectName, StatusEffectDefinition> = {
  stasis: { speed: 0.7 },
  haste: { speed: 2 },
  power: { speed: 1, attack: 1.3, reapplication: "refresh", attackStacking: "strongest" },
  flying: { speed: 1 },
  invincible: { speed: 1 },
  highFlying: { speed: 1 },
  sunder: { speed: 1, armor: 0.5 },
  frozen: { speed: 0 },
  burning: { speed: 1, reapplication: "stack" },
  reversed: { speed: 1 }
};
