import type { StatusEffect } from "../../types";
import { forEachSnapshot } from "../iteration";

export interface BurningHolder { statusEffects: StatusEffect[] }
export const BURNING_SPREAD_RADIUS = 1.2;

export function remainingBurns(unit: BurningHolder, time: number) {
  return unit.statusEffects.filter(effect => effect.name === "burning" && effect.expiresAt > time && (effect.strength ?? 0) > 0)
    .map(effect => ({ strength: effect.strength!, duration: effect.expiresAt - time }));
}

export function addBurningState(unit: BurningHolder, strength: number, duration: number, time: number) {
  if (!Number.isFinite(strength) || strength <= 0 || !Number.isFinite(duration) || duration <= 0) return false;
  // The first tick is applied by the caller immediately, with no damage source.
  unit.statusEffects.push({ name: "burning", expiresAt: time + duration, strength, nextTickAt: time + 1000 });
  return true;
}

export function advanceBurningState(unit: BurningHolder, time: number, hit: (strength: number) => boolean) {
  forEachSnapshot(unit.statusEffects, effect => {
    if (effect.name !== "burning" || effect.strength === undefined || effect.nextTickAt === undefined) return;
    while (effect.nextTickAt <= time && effect.nextTickAt < effect.expiresAt) {
      effect.nextTickAt += 1000;
      if (!hit(effect.strength)) return false;
    }
  });
  // Other status expiration paths may also remove finished burns.
  for (let index = unit.statusEffects.length - 1; index >= 0; index--) {
    const effect = unit.statusEffects[index];
    if (effect.name === "burning" && effect.expiresAt <= time) unit.statusEffects.splice(index, 1);
  }
}
