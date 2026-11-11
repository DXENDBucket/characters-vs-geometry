import type { UnitCategory } from "../types";

export interface WordDefinition {
  word: string;
  caseSensitive?: boolean;
  maxActive?: number;
  attackBonus?: number;
  targetCategory?: UnitCategory;
  maxHpBonus?: number;
  spRecoveryBonus?: number;
  overhealTransfer?: boolean;
  physicalReduction?: { idle: number; blocking: number };
  armorBonus?: number;
  magicResistanceBonus?: number;
  healingReceivedBonus?: number;
  stasisOnHit?: number;
  chainOnHit?: number;
  cardCooldownBonus?: number;
  burningOnHit?: { ratio: number; duration: number };
  formationLengthBonus?: { perLetter: number; cap: number };
  scope?: "line" | "global";
}

export const wordDefinitions: readonly WordDefinition[] = [
  { word: "AXE", attackBonus: 0.15 },
  { word: "CARE", healingReceivedBonus: 0.5 },
  { word: "CAST", spRecoveryBonus: 0.3 },
  { word: "CHAIN", chainOnHit: 0.75 },
  { word: "Charset", maxActive: 1, scope: "global", cardCooldownBonus: 0.3 },
  { word: "FIRE", burningOnHit: { ratio: 0.1, duration: 5000 } },
  { word: "ICE", stasisOnHit: 250 },
  { word: "LINK", overhealTransfer: true },
  { word: "RISK", attackBonus: 0.5, armorBonus: -0.5, magicResistanceBonus: -0.5 },
  { word: "WALL", maxActive: 1, scope: "global", targetCategory: "defense", maxHpBonus: 0.25,
    physicalReduction: { idle: 0.15, blocking: 0.3 } },
  { word: "Words", maxActive: 1, scope: "global", formationLengthBonus: { perLetter: 0.007, cap: 0.5 } }
];
