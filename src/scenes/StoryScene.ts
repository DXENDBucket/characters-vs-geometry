import Phaser from "phaser";
import { GAME_WIDTH, palette, uiTextColors } from "../config";
import { campaignOpening, storyDefinitions, type StoryDefinition } from "../data/story";
import { getLevelConfig } from "../data/levels";
import { t, type MessageKey } from "../i18n";
import { formatMonthYear } from "../localization/dateTime";
import { bindButtonHover } from "../render/buttonHover";
import { navigateToScene } from "../render/sceneNavigation";
import { createStoryPanel } from "../render/storyPanel";
import { completeLevel } from "../progress";

export interface StorySceneData {
  levelId: string;
  chapterId: string;
  mapOffset?: { x: number; y: number };
  difficulty: number;
  unlimitedFirepower: boolean;
}

export class StoryScene extends Phaser.Scene {
  private destination!: StorySceneData;
  private story: StoryDefinition = campaignOpening;
  private currentPanel = 0;
  private leaving = false;
  private panels: ReturnType<typeof createStoryPanel>[] = [];
  private nextLabel!: Phaser.GameObjects.Text;
  private previous!: Phaser.GameObjects.Rectangle;
  private previousLabel!: Phaser.GameObjects.Text;
  private progressLabel!: Phaser.GameObjects.Text;

  constructor() { super("StoryScene"); }

  init(data: StorySceneData) {
    this.destination = data;
    this.story = storyDefinitions[getLevelConfig(data.levelId).story ?? "campaignOpening"];
    this.currentPanel = 0;
    this.leaving = false;
    this.panels = [];
  }

  create() {
    this.cameras.main.setBackgroundColor(palette.black);
    this.add.text(64, 44, `${this.story.id}  ${t(this.story.title)}`, {
      fontFamily: "Arial, sans-serif", fontSize: "28px", color: "#f5f5f5"
    });
    if (this.story.date) {
      const { year, month } = this.story.date;
      this.add.text(64, 82, t("story.fixedOrderDate", { date: formatMonthYear(year, month) }), {
        fontFamily: "Arial, sans-serif", fontSize: "17px", color: uiTextColors.secondary
      }).setName("story-date");
    }
    this.button(1116, 62, 200, "story.skip", () => this.finish());
    this.panels = this.story.panels.map((panel, index) => createStoryPanel(this, panel, index));
    this.button(154, 700, 180, "button.back", () => this.returnToMap());
    const previous = this.button(792, 700, 180, "story.previous", () => this.advance(-1), () => !this.leaving && this.currentPanel > 0);
    this.previous = previous.frame;
    this.previousLabel = previous.label;
    this.nextLabel = this.button(1064, 700, 304, "story.next", () => this.advance(1)).label;
    this.progressLabel = this.add.text(GAME_WIDTH / 2, 700, "", {
      fontFamily: "monospace", fontSize: "18px", color: "#b5dfed"
    }).setOrigin(0.5);
    this.refresh(false);

    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || this.leaving) return;
      if (!["Escape", "Enter", " ", "ArrowRight", "ArrowLeft"].includes(event.key)) return;
      event.preventDefault();
      if (event.key === "Escape") this.finish();
      else this.advance(event.key === "ArrowLeft" ? -1 : 1);
    };
    this.input.keyboard?.on("keydown", onKey);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.input.keyboard?.off("keydown", onKey));
  }

  private button(x: number, y: number, width: number, key: MessageKey, action: () => void, enabled = () => !this.leaving) {
    const frame = this.add.rectangle(x, y, width, 42, palette.black)
      .setStrokeStyle(1, palette.mid).setInteractive({ useHandCursor: true });
    const label = this.add.text(x, y, t(key), { fontFamily: "Arial, sans-serif", fontSize: "18px", color: "#f5f5f5" }).setOrigin(0.5);
    frame.on("pointerdown", () => { if (enabled()) action(); });
    bindButtonHover(frame, [], enabled);
    return { frame, label };
  }

  private advance(direction: number) {
    if (this.leaving) return;
    if (direction > 0 && this.currentPanel === this.panels.length - 1) { this.finish(); return; }
    this.currentPanel = Phaser.Math.Clamp(this.currentPanel + direction, 0, this.panels.length - 1);
    this.refresh(true);
  }

  private refresh(animate: boolean) {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.panels.forEach((panel, index) => {
      this.tweens.killTweensOf(panel.content);
      panel.frame.setStrokeStyle(1, index === this.currentPanel ? 0xb5dfed : palette.dim);
      panel.content.setAlpha(1).setVisible(index <= this.currentPanel);
      if (index === this.currentPanel && animate && !reduceMotion) {
        panel.content.setAlpha(0);
        this.tweens.add({ targets: panel.content, alpha: 1, duration: 220, ease: "Sine.easeOut" });
      }
    });
    this.previous.setAlpha(this.currentPanel > 0 ? 1 : 0.3);
    this.previousLabel.setAlpha(this.currentPanel > 0 ? 1 : 0.3);
    this.nextLabel.setText(t(this.currentPanel === this.panels.length - 1 ? "story.start" : "story.next"));
    this.progressLabel.setText(`${this.currentPanel + 1} / ${this.panels.length}`);
  }

  private finish() {
    if (this.leaving) return;
    completeLevel(this.destination.levelId);
    this.returnToMap();
  }

  private returnToMap() {
    if (this.leaving) return;
    this.leaving = true;
    navigateToScene(this, "LevelSelectScene", { ...this.destination, selectedLevelId: this.destination.levelId });
  }
}
