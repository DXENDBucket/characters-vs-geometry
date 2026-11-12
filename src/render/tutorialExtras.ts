import { tDynamic } from "../i18n";
import type Phaser from "phaser";
import { BOARD_X, BOARD_Y, BOARD_WIDTH, BOARD_HEIGHT, CELL_HEIGHT, CELL_WIDTH, palette, uiTextColors } from "../config";
import { DAMAGE_SYMBOLS, t } from "../i18n";
import { createUnitBorder } from "./unitShapes";
import type { UnitCategory } from "../types";
import { damageLessons, damageRowResult } from "../game/damageTutorialLessons";
import type { TutorialPresentation } from "../game/tutorialPresentation";
import { DEMO_TARGET_COLUMN } from "../game/tutorialCombat";
import { getEnemyDisplayName } from "../enemyDisplayName";

const CATEGORY_ITEMS: Array<{ category: UnitCategory; labelKey: string }> = [
  { category: "production", labelKey: "tutorial.types.category.production" },
  { category: "attack", labelKey: "tutorial.types.category.attack" },
  { category: "defense", labelKey: "tutorial.types.category.defense" },
  { category: "function", labelKey: "tutorial.types.category.function" },
  { category: "healing", labelKey: "tutorial.types.category.healing" }
];

export function createCategoryLegend(scene: Phaser.Scene) {
  const width = 850;
  const height = 132;
  const centerX = BOARD_X + BOARD_WIDTH / 2;
  const centerY = BOARD_Y + BOARD_HEIGHT / 2;
  const plate = scene.add.rectangle(0, 0, width, height, palette.black, 0.96).setStrokeStyle(2, palette.mid, 0.92);
  const title = scene.add
    .text(0, -48, t("tutorial.types.legendTitle"), {
      color: "#f5f5f5",
      fontFamily: "monospace",
      fontSize: "15px",
      fontStyle: "700"
    })
    .setOrigin(0.5);
  const children: Phaser.GameObjects.GameObject[] = [plate, title];
  const gap = 160;
  const startX = -gap * 2;

  CATEGORY_ITEMS.forEach((item, index) => {
    const x = startX + index * gap;
    const border = createUnitBorder(scene, item.category, 18, 2).setPosition(x, -7);
    const label = scene.add
      .text(x, 31, tDynamic(item.labelKey), {
        align: "center",
        color: "#d8d8d8",
        fontFamily: "monospace",
        fontSize: "12px",
        fontStyle: "700"
      })
      .setOrigin(0.5, 0);
    children.push(border, label);
  });

  return scene.add.container(centerX, centerY, children).setDepth(168);
}

export function drawDamageTutorial(scene: Phaser.Scene, diagram: Phaser.GameObjects.Container,
  state: NonNullable<TutorialPresentation["damage"]>) {
  const lesson = damageLessons[state.index];
  diagram.removeAll(true);
  const text = (x: number, y: number, value: string, size = 20, color = uiTextColors.primary, width = BOARD_WIDTH - 72) => {
    const label = scene.add.text(x, y, value, { fontFamily: "monospace", fontSize: `${size}px`, color,
      wordWrap: { width, useAdvancedWrap: true }, lineSpacing: 6 });
    diagram.add(label);
    return label;
  };
  text(BOARD_X + 36, BOARD_Y + 24, t("tutorial.damage.lab"), 18, uiTextColors.secondary);
  if (!lesson) {
    text(BOARD_X + 36, BOARD_Y + 90, t("tutorial.damage.formula"), 26);
    const keys = ["physical", "magic", "true"] as const;
    keys.forEach((type, i) => {
      const color = type === "physical" ? "#f5f5f5" : type === "magic" ? "#9fdcff" : "#ffd75a";
      text(BOARD_X + 36, BOARD_Y + 170 + i * 82, `${DAMAGE_SYMBOLS[type]}  ${t(`tutorial.damage.legend.${type}`)}`, 20, color);
    });
    text(BOARD_X + 36, BOARD_Y + BOARD_HEIGHT - 64, t("tutorial.damage.scope"), 14, uiTextColors.secondary);
    return;
  }
  lesson.rows.forEach((row, index) => {
    const result = damageRowResult(row), hp = state.remainingHp[index] ?? result.maxHp;
    const color = result.type === "physical" ? "#f5f5f5" : result.type === "magic" ? "#9fdcff" : "#ffd75a";
    const y = BOARD_Y + (row.lane + .5) * CELL_HEIGHT;
    text(BOARD_X + 36, y - 68, `${row.card} Lv.${row.level}  ${DAMAGE_SYMBOLS[result.type]}  ${t(`tutorial.damage.${result.type}.title`)}`, 20, color);
    text(BOARD_X + 36, y + 44, t("tutorial.damage.liveHit", { raw: result.raw, perHit: Number(result.perHit.toFixed(2)),
      lost: result.maxHp - hp }), 18, color, BOARD_WIDTH - 280);
    const x = BOARD_X + (DEMO_TARGET_COLUMN + .5) * CELL_WIDTH;
    text(x - 70, y - 70, getEnemyDisplayName(row.enemy), 16, uiTextColors.primary, 210);
    text(x - 70, y + 32, `${hp} / ${result.maxHp}`, 16, uiTextColors.primary, 220);
    text(x - 70, y + 58, t("tutorial.damage.defenses", { armor: result.armor, resistance: result.resistance }), 14, uiTextColors.secondary, 220);
  });
  text(BOARD_X + 36, BOARD_Y + BOARD_HEIGHT - 30,
    t(state.running ? "tutorial.damage.running" : state.fired ? "tutorial.damage.observed" : "tutorial.damage.ready"), 14, uiTextColors.secondary);
}
