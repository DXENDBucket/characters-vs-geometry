import { TutorialPresentation, type TutorialRuntime } from "./tutorial";
import { damageLessons, DAMAGE_DEMONSTRATION_MS, damageRowResult } from "./damageTutorialLessons";
import { copyTutorialState, type TutorialState } from "./tutorialState";

export class DamageTutorialController {
  readonly presentation = new TutorialPresentation(damageLessons.length + 2, "tutorial.damage.progress");
  private index = -1;
  private fired = false;
  private startedAt: number | null = null;
  private destroyed = false;
  constructor(private readonly runtime: TutorialRuntime) { this.refresh(); }
  update() {
    if (this.destroyed) return;
    if (this.startedAt !== null && this.runtime.getBattleTime() - this.startedAt >= DAMAGE_DEMONSTRATION_MS) {
      this.runtime.combatDemo?.stop();
      this.startedAt = null;
    }
    this.refresh();
  }
  destroy() { this.destroyed = true; }
  advance() {
    if (this.destroyed || this.startedAt !== null) return;
    if (this.index >= damageLessons.length) { this.runtime.finish(); return; }
    if (this.index >= 0 && !this.fired) {
      this.fired = true;
      this.startedAt = this.runtime.getBattleTime();
      this.runtime.combatDemo?.start(damageLessons[this.index].rows);
    } else {
      this.index++; this.fired = false;
      this.runtime.combatDemo?.prepare(damageLessons[this.index]?.rows ?? []);
    }
    this.refresh();
  }
  snapshot(): TutorialState { return { version: 1, kind: "tutorialDamage", index: this.index, fired: this.fired, startedAt: this.startedAt }; }
  restore(value: TutorialState) {
    const state = copyTutorialState(value, "tutorialDamage");
    this.index = state.index; this.fired = state.fired; this.startedAt = state.startedAt;
    this.refresh();
  }
  private refresh() {
    const lesson = damageLessons[this.index];
    const id = this.index < 0 ? "intro" : lesson?.id ?? "complete";
    this.presentation.setCopy({ lesson: this.index + 2, titleKey: `tutorial.damage.${id}.title`,
      bodyKey: `tutorial.damage.${id}.body`,
      buttonKey: this.startedAt !== null ? undefined : !lesson ? this.index < 0 ? "tutorial.continue" : "tutorial.finish"
        : this.fired ? "tutorial.continue" : "tutorial.damage.fire" });
    this.presentation.damage = { index: this.index, fired: this.fired, running: this.startedAt !== null,
      remainingHp: lesson?.rows.map(row => {
        const enemy = this.runtime.getEnemies().find(enemy => enemy.lane === row.lane && enemy.kind === row.enemy);
        return Math.max(0, Math.round(enemy?.hp ?? (this.fired ? 0 : damageRowResult(row).maxHp)));
      }) ?? [] };
  }
}
