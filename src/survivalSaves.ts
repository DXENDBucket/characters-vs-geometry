import { gameStorage } from "./storage";
import { levelConfigs } from "./data/levels";
import { DIFFICULTY_VERSION, migrateDifficulty, validStoredDifficulty } from "./config";
import { cardDefinitions } from "./data/cards";
import { isEnemyKind } from "./game/enemyIdentity";
import { validateSaveGraph, type SaveGraph } from "./game/saveGraph";
import { validateBattleSave } from "./game/validateBattleSave";
import type { CardId } from "./types";
import { isLoadoutCardId } from "./game/cardEligibility";
import { deploymentCardId, uniqueLoadout } from "./game/cardIdentity";
import { migrateTowerRoles, needsTowerRoleMigration, swappedTowerRole } from "./game/towerRoleMigration";

const PREFIX = "charset-survival-v1:";
const cards = new Set<string>(cardDefinitions.map(card => card.id));
export interface SurvivalSave {
  version: 1;
  levelId: string;
  savedAt: number;
  wave: number;
  difficulty: number;
  difficultyVersion?: number;
  unlimitedFirepower: boolean;
  selectedCards: CardId[];
  graph: SaveGraph;
}

export function validateSurvivalSave(save: SurvivalSave) {
  if (save?.graph) {
    validateSaveGraph(save.graph);
    if (needsTowerRoleMigration(save.graph) && Array.isArray(save.selectedCards))
      save = { ...save, selectedCards: save.selectedCards.map(swappedTowerRole), graph: migrateTowerRoles(save.graph) };
  }
  if (!save || save.version !== 1 || !Object.hasOwn(levelConfigs, save.levelId) || !levelConfigs[save.levelId].survival ||
      !Number.isSafeInteger(save.wave) || save.wave < 0 || !Number.isFinite(save.savedAt) ||
      !validStoredDifficulty(save.difficulty, save.difficultyVersion) ||
      typeof save.unlimitedFirepower !== "boolean" || !Array.isArray(save.selectedCards) ||
      save.selectedCards.length > 10 || save.selectedCards.some(id => !isLoadoutCardId(id)) ||
      uniqueLoadout(save.selectedCards, 10).length !== save.selectedCards.length) throw new Error("Invalid survival save");
  validateSaveGraph(save.graph);
  for (const node of save.graph.nodes) {
    const data = node.data;
    if (node.kind === "tower" && !cards.has(data.type as string)) throw new Error("Unknown saved tower");
    if (node.kind === "tower" && data.sourceCardId !== undefined &&
        (!isLoadoutCardId(data.sourceCardId) || deploymentCardId(data.sourceCardId) !== data.type)) throw new Error("Invalid tower source card");
    if (node.kind === "tower" && data.copiedType !== undefined &&
        (data.type !== "@" || !cards.has(data.copiedType as string))) throw new Error("Unknown copied tower");
    if (node.kind === "tower" && data.copyRevision !== undefined &&
        (!Number.isSafeInteger(data.copyRevision) || (data.copyRevision as number) < 0)) throw new Error("Invalid copy revision");
    if (node.kind === "enemy" && !isEnemyKind(data.kind)) throw new Error("Unknown saved enemy");
    if (node.kind !== "object" && node.kind !== "array") {
      for (const field of ["x", "y"]) if (typeof data[field] !== "number" || !Number.isFinite(data[field])) throw new Error("Invalid unit position");
      if ("body" in data || "shape" in data) throw new Error("Visual objects cannot be loaded from saves");
    }
  }
  const level = levelConfigs[save.levelId];
  validateBattleSave(save.graph, save.wave, level.bossEndless ? level.bossKind : undefined);
}

export function readSurvivalSave(levelId: string): SurvivalSave | undefined {
  try {
    const raw = gameStorage().getItem(PREFIX + levelId);
    if (!raw) return;
    const save = JSON.parse(raw) as SurvivalSave;
    validateSurvivalSave(save);
    if (save.levelId === levelId) return { ...save,
      selectedCards: needsTowerRoleMigration(save.graph) ? save.selectedCards.map(swappedTowerRole) : save.selectedCards,
      graph: migrateTowerRoles(save.graph),
      difficulty: migrateDifficulty(save.difficulty, save.difficultyVersion), difficultyVersion: DIFFICULTY_VERSION };
  } catch {
    // Leave unrecognized saves intact until an explicit new run or progress reset.
  }
}

export function writeSurvivalSave(save: SurvivalSave): boolean {
  try {
    validateSurvivalSave(save);
    gameStorage().setItem(PREFIX + save.levelId, JSON.stringify(save));
    return true;
  } catch { return false; }
}

export function deleteSurvivalSave(levelId: string) {
  try { gameStorage().removeItem(PREFIX + levelId); } catch { /* Storage may be disabled. */ }
}

export function clearSurvivalSaves() {
  for (const level of Object.values(levelConfigs)) if (level.survival) deleteSurvivalSave(level.id);
}
