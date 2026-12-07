import Phaser from "phaser";
import { palette, uiTextColors } from "../config";
import { t } from "../i18n";
import { createHeaderNavigation, createPageHeading } from "../render/pageHeader";
import { navigateToScene } from "../render/sceneNavigation";

export class CreditsScene extends Phaser.Scene {
  constructor() {
    super("CreditsScene");
  }

  create() {
    this.cameras.main.setBackgroundColor(palette.black);
    createPageHeading(this, t("credits.title"), "Charset");
    const back = () => navigateToScene(this, "MainMenuScene");
    createHeaderNavigation(this, [{ label: t("button.back"), run: back }]);
    this.input.keyboard?.on("keydown-ESC", back);
    this.events.once("shutdown", () => this.input.keyboard?.off("keydown-ESC", back));

    const width = 800;
    const x = (this.scale.width - width) / 2;
    let y = 172;
    const text = (value: string, size: number, color: string) => this.add.text(x, y, value, {
      fontFamily: "monospace", fontSize: `${size}px`, color,
      wordWrap: { width, useAdvancedWrap: true }, lineSpacing: 7
    });
    const section = (heading: string, body: string, size = 21) => {
      this.add.rectangle(x, y - 18, width, 1, palette.dim).setOrigin(0);
      y += text(heading, 16, uiTextColors.secondary).height + 12;
      y += text(body, size, uiTextColors.primary).height + 52;
    };
    section(t("credits.creator"), "EndXiom-WaterBucket", 38);
    section(t("credits.music"), t("credits.musicBody"));
    section(t("credits.inspiration"), t("credits.inspirationBody"));
    text(t("credits.thanks"), 18, uiTextColors.secondary);
  }
}
