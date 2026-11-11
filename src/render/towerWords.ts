import type Phaser from "phaser";
import type { Tower } from "../types";
import { palette, BOARD_X, BOARD_Y, CELL_WIDTH, CELL_HEIGHT } from "../config";
import { towerWordMatches, towerWordCells, type TowerWordMatch } from "../game/towerWords";
import { physicalTowerCell, towerCell } from "../game/towerTopology";
import { cellBoundaryEdges } from "./cellOutline";

const frames = new WeakMap<Phaser.Scene, Map<string, Phaser.GameObjects.Graphics>>();
const activeWords = new WeakMap<Phaser.Scene, Set<string>>();

export function syncTowerWordVisuals(scene: Phaser.Scene, towers: Tower[], time: number, flashCards?: () => void) {
  let marks = frames.get(scene);
  if (!marks) {
    marks = new Map(); frames.set(scene, marks);
    scene.events.once("shutdown", () => frames.delete(scene));
  }
  const present = new Set<string>();
  const previous = activeWords.get(scene) ?? new Set<string>(), current = new Set<string>();
  for (const match of towerWordMatches(towers)) {
    const id = `${match.definition.word}:${match.origin.lane}:${match.origin.column}:${match.direction.lane}:${match.direction.column}:${match.towers.map(t => t.id).join(",")}`;
    present.add(id);
    let graphic = marks.get(id);
    if (!graphic) {
      graphic = scene.add.graphics().setDepth(18).setName("word-frame");
      marks.set(id, graphic);
    }
    drawWordFrame(graphic, match, time);
    if (match.active) {
      current.add(id);
      if (!previous.has(id)) {
        if (match.definition.cardCooldownBonus) flashCards?.();
        else flashWordCells(scene, match);
      }
    }
  }
  if (!activeWords.has(scene)) scene.events.once("shutdown", () => activeWords.delete(scene));
  activeWords.set(scene, current);
  for (const [id, graphic] of marks) {
    if (!present.has(id)) { graphic.destroy(); marks.delete(id); }
  }
}

function drawWordFrame(graphic: Phaser.GameObjects.Graphics, match: TowerWordMatch, time: number) {
  if (match.towers.some(tower => {
    const logical = towerCell(tower);
    return logical.lane !== tower.lane || logical.column !== tower.column;
  })) {
    drawMappedWordFrame(graphic, match, time);
    return;
  }
  const angle = Math.atan2(match.direction.lane * CELL_HEIGHT, match.direction.column * CELL_WIDTH);
  const cos = Math.cos(angle), sin = Math.sin(angle);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  // Ordinary words follow the letters' actual animated positions.
  for (const member of match.towers) {
    const { x, y } = (member as Tower).body;
    const u = x * cos + y * sin, v = -x * sin + y * cos;
    minX = Math.min(minX, u); maxX = Math.max(maxX, u);
    minY = Math.min(minY, v); maxY = Math.max(maxY, v);
  }
  const padding = 36 * (Math.abs(cos) + Math.abs(sin));
  minX -= padding; maxX += padding; minY -= padding; maxY += padding;
  const centerX = (minX + maxX) / 2, centerY = (minY + maxY) / 2;
  const width = maxX - minX, height = maxY - minY;
  graphic.setPosition(centerX * cos - centerY * sin, centerX * sin + centerY * cos).setRotation(angle);
  graphic.clear().lineStyle(2, match.active ? palette.gold : 0x8c343e, .85);
  const corners = [[-width / 2, -height / 2], [width / 2, -height / 2], [width / 2, height / 2], [-width / 2, height / 2]];
  const phase = time / 45 % 12;
  let distance = 0;
  for (let edge = 0; edge < 4; edge++) {
    const [x, y] = corners[edge], [endX, endY] = corners[(edge + 1) % 4];
    const length = edge % 2 === 0 ? width : height;
    for (let start = phase - distance - Math.ceil((phase - distance) / 12) * 12; start < length; start += 12) {
      const a = Math.max(0, start), b = Math.min(length, start + 7);
      if (b <= a) continue;
      graphic.lineBetween(x + (endX - x) * a / length, y + (endY - y) * a / length,
        x + (endX - x) * b / length, y + (endY - y) * b / length);
    }
    distance += length;
  }
}

function drawMappedWordFrame(graphic: Phaser.GameObjects.Graphics, match: TowerWordMatch, time: number) {
  graphic.setPosition(0, 0).setRotation(0).clear().lineStyle(2, match.active ? palette.gold : 0x8c343e, .85);
  const phase = time / 45 % 12;
  for (const { from, to } of cellBoundaryEdges(match.towers)) {
    const x = BOARD_X + from.column * CELL_WIDTH, y = BOARD_Y + from.lane * CELL_HEIGHT;
    const dx = (to.column - from.column) * CELL_WIDTH, dy = (to.lane - from.lane) * CELL_HEIGHT;
    const length = Math.hypot(dx, dy);
    for (let start = phase - 12; start < length; start += 12) {
      const a = Math.max(0, start), b = Math.min(length, start + 7);
      if (b > a) graphic.lineBetween(x + dx * a / length, y + dy * a / length,
        x + dx * b / length, y + dy * b / length);
    }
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
