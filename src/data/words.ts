export interface WordDefinition {
  word: string;
  caseSensitive?: boolean;
  maxActive?: number;
  attackBonus?: number;
  cardCooldownBonus?: number;
  burningOnHit?: { ratio: number; duration: number };
  scope?: "line" | "global";
}

export const wordDefinitions: readonly WordDefinition[] = [
  { word: "AXE", attackBonus: 0.15 },
  { word: "Charset", maxActive: 1, scope: "global", cardCooldownBonus: 0.3 },
  { word: "FIRE", burningOnHit: { ratio: 0.07, duration: 5000 } }
];
