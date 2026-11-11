import type Phaser from "phaser";
import type { Tower } from "../types";
import { palette, BOARD_X, BOARD_Y, CELL_WIDTH, CELL_HEIGHT } from "../config";
import { towerWordMatches, towerWordCells, type TowerWordMatch } from "../game/towerWords";
import { physicalTowerCell } from "../game/towerTopology";

const marks = new WeakMap<Tower, { graphic: Phaser.GameObjects.Graphics; active: boolean }>();
const activeWords = new WeakMap<Phaser.Scene, Set<string>>();

export function syncTowerWordVisuals(scene: Phaser.Scene, towers: Tower[], time: number) {
  const states = new Map<Tower, boolean>();
  const previous = activeWords.get(scene) ?? new Set<string>(), current = new Set<string>();
  for (const match of towerWordMatches(towers)) {
    for (const tower of match.towers) states.set(tower as Tower, match.active || states.get(tower as Tower) === true);
    if (match.active) {
      const id = `${match.definition.word}:${match.origin.lane}:${match.origin.column}:${match.direction.lane}:${match.direction.column}:${match.towers.map(t => t.id).join(",")}`;
      current.add(id);
      if (!previous.has(id)) flashWordCells(scene, match);
    }
  }
  if (!activeWords.has(scene)) scene.events.once("shutdown", () => activeWords.delete(scene));
  activeWords.set(scene, current);
  for (const tower of towers) {
    const active = states.get(tower);
    let mark = marks.get(tower);
    if (active === undefined) { mark?.graphic.setVisible(false); continue; }
    if (!mark || !mark.graphic.scene) {
      const graphic = tower.body.scene.add.graphics().setName("word-frame");
      tower.body.addAt(graphic, 0);
      mark = { graphic, active: !active };
      marks.set(tower, mark);
    }
    if (mark.active !== active) {
      mark.active = active;
      mark.graphic.clear().lineStyle(2, active ? palette.gold : 0x8c343e, .85);
      const radius = 36, side = radius * 2;
      for (let edge = 0; edge < 4; edge++) {
        for (let offset = 0; offset < side; offset += 12) {
          const a = -radius + offset, b = Math.min(radius, a + 7);
          if (edge === 0) mark.graphic.lineBetween(a, -radius, b, -radius);
          if (edge === 1) mark.graphic.lineBetween(radius, a, radius, b);
          if (edge === 2) mark.graphic.lineBetween(-a, radius, -b, radius);
          if (edge === 3) mark.graphic.lineBetween(-radius, -a, -radius, -b);
        }
      }
    }
    mark.graphic.setVisible(true).setRotation(time / 6000);
  }
}

function flashWordCells(scene: Phaser.Scene, match: TowerWordMatch) {
  const cells = towerWordCells(match).map(cell => physicalTowerCell(match.towers[0], cell));
  const graphic = scene.add.graphics().setDepth(12).setName("word-activation-wave");
  scene.tweens.addCounter({ from: 0, to: 1, duration: 700,
    onUpdate: tween => {
      graphic.clear();
      const progress = tween.getValue() ?? 0;
      for (let i = 0; i < cells.length; i++) {
        const phase = (progress - i / Math.max(1, cells.length - 1) * .35) / .65;
        if (phase <= 0 || phase >= 1) continue;
        const intensity = Math.sin(phase * Math.PI);
        const cell = cells[i], inset = 5 + phase * 4;
        const x = BOARD_X + cell.column * CELL_WIDTH + inset, y = BOARD_Y + cell.lane * CELL_HEIGHT + inset;
        graphic.fillStyle(palette.gold, intensity * .09).fillRect(x, y, CELL_WIDTH - inset * 2, CELL_HEIGHT - inset * 2);
        graphic.lineStyle(1.5, palette.gold, intensity * .55).strokeRect(x, y, CELL_WIDTH - inset * 2, CELL_HEIGHT - inset * 2);
      }
    }, onComplete: () => graphic.destroy()
  });
}
