import type { CardId } from "../types";
import { TutorialPresentation, type TutorialRuntime } from "./tutorial";
import { copyTutorialState, TUTORIAL_STEPS, type TutorialState } from "./tutorialState";
import { towerWordMatches } from "./towerWords";

export const WORD_TUTORIAL_LOADOUT = ["A", "X", "E"] as const satisfies readonly CardId[];
type WordStep = typeof TUTORIAL_STEPS.tutorialWords[number];
const horizontal = [{ id: "A", lane: 3, column: 2 }, { id: "X", lane: 3, column: 3 }, { id: "E", lane: 3, column: 4 }] as const;
const extension = [{ id: "A", lane: 3, column: 7 }] as const;
const vertical = [{ id: "A", lane: 1, column: 4 }, { id: "X", lane: 2, column: 4 }, { id: "E", lane: 3, column: 4 }] as const;
type Placement = { id: CardId; lane: number; column: number };

export class WordTutorialController {
  readonly presentation = new TutorialPresentation(7, "tutorial.words.progress");
  private step: WordStep = "intro";
  private destroyed = false;
  constructor(private readonly runtime: TutorialRuntime) { this.refresh(); }
  snapshot(): TutorialState { return { version: 1, kind: "tutorialWords", step: this.step }; }
  restore(value: TutorialState) {
    this.step = copyTutorialState(value, "tutorialWords").step;
    this.refresh();
  }
  destroy() { this.destroyed = true; }
  update() {
    if (this.destroyed) return;
    if (this.step !== "intro" && this.step !== "horizontal" && !this.hasFormation(horizontal)) this.step = "horizontal";
    if (this.step === "horizontal" && this.hasFormation(horizontal)) this.step = "effect";
    if (this.step === "extend" && this.placed(extension[0])?.wordAttackBonus) this.step = "line";
    if (this.step === "vertical" && this.hasFormation(vertical)) this.step = "complete";
    this.refresh();
  }
  advance() {
    if (this.destroyed) return;
    this.update();
    if (this.step === "intro") this.step = "horizontal";
    else if (this.step === "effect") this.step = "extend";
    else if (this.step === "line") this.step = "vertical";
    else if (this.step === "complete") { this.runtime.finish(); return; }
    this.refresh();
  }
  private placed(cell: Placement) {
    return this.runtime.getTowers().find(tower => tower.inPlay && !tower.transient && !tower.nullified &&
      tower.type === cell.id && tower.lane === cell.lane && tower.column === cell.column);
  }
  private hasFormation(cells: readonly Placement[]) {
    const members = cells.map(cell => this.placed(cell));
    return members.every(Boolean) && towerWordMatches(this.runtime.getTowers()).some(match =>
      match.active && match.definition.word === "AXE" && members.every(member => match.towers.includes(member!)));
  }
  private refresh() {
    const button = ["intro", "effect", "line", "complete"].includes(this.step);
    this.presentation.setCopy({ lesson: TUTORIAL_STEPS.tutorialWords.indexOf(this.step) + 1,
      titleKey: `tutorial.words.${this.step}.title`, bodyKey: `tutorial.words.${this.step}.body`,
      buttonKey: button ? this.step === "complete" ? "tutorial.finish" : "tutorial.continue" : undefined });
    this.presentation.beginHighlights();
    const placements = this.step === "horizontal" ? horizontal : this.step === "extend" ? extension : this.step === "vertical" ? vertical : [];
    for (const cell of placements) if (!this.placed(cell)) {
      this.presentation.drawCardHighlight(cell.id);
      this.presentation.drawCellHighlight(cell.lane, cell.column);
      this.presentation.drawPlacementHint(cell.id, cell.lane, cell.column);
    }
    if (this.step === "line") this.presentation.drawCellHighlight(extension[0].lane, extension[0].column);
    if (this.step === "complete") this.presentation.drawCellHighlight(vertical[2].lane, vertical[2].column);
  }
}
