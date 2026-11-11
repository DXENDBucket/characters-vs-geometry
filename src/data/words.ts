export interface WordDefinition {
  word: string;
  caseSensitive?: boolean;
  maxActive?: number;
  attackBonus: number;
}

export const wordDefinitions: readonly WordDefinition[] = [
  { word: "AXE", attackBonus: 0.15 }
];
