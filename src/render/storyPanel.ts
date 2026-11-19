import Phaser from "phaser";
import { ICOSAHEDRON_EDGES, ICOSAHEDRON_UNIT_VERTICES } from "../bosses/cubeBoss";
import { palette } from "../config";
import type { StoryPanel } from "../data/story";
import { t } from "../i18n";
import { getCardDefinition } from "../registry/cardDefinitions";
import { createEnemyShape, createUnitBorder } from "./unitShapes";
import { drawDelBoss } from "./delBoss";

function letter(scene: Phaser.Scene, parent: Phaser.GameObjects.Container, id: "A" | "B" | "D" | "X", x: number, y: number, size = 27) {
  const root = scene.add.container(x, y);
  const border = createUnitBorder(scene, getCardDefinition(id).category, size, 2);
  const glyph = scene.add.text(0, 0, id, { fontFamily: "monospace", fontSize: `${size * 1.2}px`, color: "#f5f5f5" }).setOrigin(0.5);
  root.add([border, glyph]);
  parent.add(root);
  return root;
}

function geometry(g: Phaser.GameObjects.Graphics, x: number, y: number, radius: number, sides: number) {
  if (sides === 0) { g.strokeCircle(x, y, radius); return; }
  g.beginPath();
  for (let i = 0; i < sides; i++) {
    const angle = i * Math.PI * 2 / sides - Math.PI / 2;
    const px = x + Math.cos(angle) * radius;
    const py = y + Math.sin(angle) * radius;
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  g.closePath().strokePath();
}

function alphaBrothers(scene: Phaser.Scene, art: Phaser.GameObjects.Container, x: number, y: number) {
  const style = { fontFamily: "serif", fontSize: "48px", color: "#f5f5f5" };
  art.add([
    scene.add.text(x, y, "Α", style).setOrigin(0.5),
    scene.add.text(x + 50, y, "α", style).setOrigin(0.5)
  ]);
}

function heartLeader(scene: Phaser.Scene, art: Phaser.GameObjects.Container, x: number, y: number) {
  const heart = createEnemyShape(scene, "heart").setPosition(x, y).setName("story-heart-leader");
  art.add(heart);
}

function drawIcosahedronPortrait(g: Phaser.GameObjects.Graphics, x: number, y: number) {
  const tilt = 0.34, turn = 0.55, size = 24;
  const points = ICOSAHEDRON_UNIT_VERTICES.map(([vx, vy, vz]) => {
    const ux = vx * Math.cos(turn) + vz * Math.sin(turn);
    const uz = vz * Math.cos(turn) - vx * Math.sin(turn);
    return { x: x + ux * size, y: y + (vy * Math.cos(tilt) - uz * Math.sin(tilt)) * size, depth: vy * Math.sin(tilt) + uz * Math.cos(tilt) };
  });
  for (const [from, to] of ICOSAHEDRON_EDGES) {
    const a = points[from], b = points[to];
    const front = a.depth + b.depth < 0;
    g.lineStyle(front ? 2 : 1, front ? palette.white : palette.dim);
    g.lineBetween(a.x, a.y, b.x, b.y);
  }
}

export function createStoryPanel(scene: Phaser.Scene, panel: StoryPanel, index: number) {
  const root = scene.add.container(panel.x, panel.y).setName(`story-panel-${index}`);
  const frame = scene.add.rectangle(0, 0, panel.width, panel.height, palette.black)
    .setOrigin(0).setStrokeStyle(1, palette.mid);
  const content = scene.add.container(0, 0).setName("story-content");
  const caption = scene.add.text(22, 20, t(panel.caption), {
    fontFamily: "Arial, sans-serif", fontSize: "20px", color: "#f5f5f5",
    lineSpacing: 6, wordWrap: { width: panel.width - 44, useAdvancedWrap: true }
  }).setName("story-caption");
  for (let fontSize = 20; caption.height > 96 && fontSize > 14;) caption.setFontSize(--fontSize);
  const art = scene.add.container(0, panel.height - 70);
  content.add([caption, art]);
  root.add([frame, content]);
  const g = scene.add.graphics().lineStyle(1, palette.dim, 1);
  art.add(g);

  if (panel.illustration === "briefing") {
    alphaBrothers(scene, art, 64, -3);
    g.lineStyle(1, palette.mid);
    g.strokePoints([
      { x: 182, y: -34 }, { x: 282, y: -43 }, { x: 373, y: -30 },
      { x: 480, y: -42 }, { x: 618, y: -30 }, { x: 611, y: 35 },
      { x: 508, y: 43 }, { x: 408, y: 32 }, { x: 296, y: 42 }, { x: 187, y: 31 }
    ], true);
    g.lineBetween(294, -39, 309, -6);
    g.lineBetween(309, -6, 278, 37);
    g.lineBetween(414, -32, 438, 4);
    g.lineBetween(438, 4, 422, 34);
    g.lineBetween(187, -5, 309, -6);
    g.lineBetween(438, 4, 611, 19);
    g.strokeRect(225, -26, 23, 13);
    g.strokeRect(336, 16, 34, 12);
    g.strokeRect(478, -27, 26, 12);
    const route = [{ x: 218, y: 22 }, { x: 319, y: 7 }, { x: 429, y: -11 }, { x: 549, y: -11 }];
    g.lineStyle(2, 0xb5dfed);
    for (let i = 1; i < route.length; i++) {
      const a = route[i - 1], b = route[i];
      for (let step = 0; step < 6; step++) {
        const start = step / 6, end = (step + 0.55) / 6;
        g.lineBetween(a.x + (b.x - a.x) * start, a.y + (b.y - a.y) * start,
          a.x + (b.x - a.x) * end, a.y + (b.y - a.y) * end);
      }
    }
    g.strokeCircle(214, 23, 4);
    geometry(g, 573, -11, 10, 3);
    g.strokeCircle(573, -11, 22);
  } else if (panel.illustration === "incursion") {
    g.lineBetween(26, 38, panel.width - 26, 38);
    g.lineStyle(2, palette.white);
    geometry(g, 82, -4, 25, 0);
    geometry(g, 185, -4, 31, 3);
    geometry(g, 292, -4, 30, 4);
    g.lineStyle(1, palette.mid);
    geometry(g, 386, -20, 20, 3);
    geometry(g, 433, 12, 16, 0);
  } else if (panel.illustration === "will") {
    // A broken boundary suggests an unseen command, without assigning the deity a body.
    g.lineStyle(1, palette.mid);
    g.lineBetween(35, -40, 160, -40);
    g.lineBetween(260, -40, 385, -40);
    g.lineBetween(160, -40, 177, -31);
    g.lineBetween(260, -40, 242, -49);
    g.lineStyle(1, 0xb5dfed, 0.7);
    for (const x of [120, 210, 300]) g.lineBetween(210, -27, x, 1);
    g.lineStyle(2, palette.white);
    geometry(g, 120, 20, 18, 3);
    geometry(g, 210, 20, 18, 4);
    geometry(g, 300, 20, 18, 0);
  } else if (panel.illustration === "aftermath") {
    g.lineBetween(26, 38, panel.width - 26, 38);
    letter(scene, art, "A", 84, 5);
    letter(scene, art, "B", 168, 5);
    g.lineStyle(1, palette.mid);
    g.strokePoints([{ x: 304, y: 30 }, { x: 304, y: -22 }, { x: 342, y: -38 }, { x: 394, y: -17 },
      { x: 394, y: 23 }, { x: 365, y: 34 }]);
    g.lineBetween(304, -22, 358, -7);
    g.lineBetween(358, -7, 394, -17);
    g.lineBetween(358, -7, 350, 15);
    g.lineBetween(404, 33, 432, 37);
    g.lineBetween(473, 37, 487, 24);
    g.lineBetween(487, 24, 509, 37);
  } else if (panel.illustration === "regrouping") {
    g.lineStyle(1, palette.mid);
    g.strokeRect(28, -42, panel.width - 56, 84);
    const target = { x: 358, y: 0 };
    for (const [x, y] of [[75, -26], [87, 28], [209, -25]]) {
      geometry(g, x, y, 9, 3);
      const endX = target.x - 30, endY = y * 0.12;
      g.lineBetween(x + 17, y, endX, endY);
      g.lineBetween(endX, endY, endX - 8, endY - 5);
      g.lineBetween(endX, endY, endX - 8, endY + 5);
    }
    g.lineStyle(2, 0xb5dfed);
    geometry(g, target.x, target.y, 17, 3);
    g.strokeCircle(target.x, target.y, 27);
  } else if (panel.illustration === "brothers") {
    alphaBrothers(scene, art, 76, -1);
    g.lineStyle(1, palette.mid);
    g.lineBetween(167, 0, 220, 0);
    g.lineBetween(220, 0, 235, -15);
    g.strokeRect(235, -35, 150, 70);
    g.lineStyle(2, palette.white);
    geometry(g, 273, 4, 17, 3);
    geometry(g, 325, 4, 17, 3);
    g.lineStyle(1, 0xb5dfed);
    g.lineBetween(348, -10, 367, -10);
    g.lineBetween(348, 0, 375, 0);
    g.lineBetween(348, 10, 367, 10);
  } else if (panel.illustration === "offensive") {
    g.lineBetween(26, 38, panel.width - 26, 38);
    g.lineStyle(2, palette.white);
    geometry(g, 512, -6, 35, 3);
    for (const [x, y] of [[512, -41], [482, 12], [542, 12]]) g.lineBetween(515, 0, x, y);
    for (const [x, y] of [[115, 6], [205, 6], [295, 6], [365, -12]]) {
      geometry(g, x, y, 18, 3);
      g.lineStyle(1, palette.mid);
      g.lineBetween(x + 28, y - 4, x + 61, y - 4);
      g.lineBetween(x + 28, y + 4, x + 49, y + 4);
      g.lineStyle(2, palette.white);
    }
  } else if (panel.illustration === "settlement") {
    g.lineStyle(1, palette.mid);
    g.lineBetween(24, 38, 622, 38);
    g.lineBetween(254, 38, 326, -29);
    g.lineBetween(410, 38, 350, -29);
    for (const [x, y, width, height] of [[216, -27, 58, 48], [285, -40, 35, 35], [371, -35, 44, 35], [433, -43, 67, 65]]) {
      g.strokeRect(x, y, width, height);
      g.lineBetween(x + width * 0.35, y + height, x + width * 0.35, y + height - 16);
    }
    letter(scene, art, "A", 70, 6, 23);
    letter(scene, art, "B", 143, 6, 23);
    g.lineStyle(2, palette.white);
    geometry(g, 557, -3, 23, 5);
    g.lineStyle(1, 0xb5dfed, 0.85);
    g.lineBetween(274, -8, 314, -20);
    g.lineBetween(314, -20, 394, -17);
    g.lineBetween(394, -17, 467, -5);
    g.lineBetween(467, -5, 529, -3);
    for (const [x, y] of [[274, -8], [394, -17], [467, -5]]) g.strokeCircle(x, y, 4);
  } else if (panel.illustration === "spellAmbush") {
    g.lineStyle(1, palette.mid);
    g.lineBetween(26, 38, panel.width - 26, 38);
    g.strokeRect(182, -35, 45, 73);
    g.strokeRect(292, -42, 40, 32);
    letter(scene, art, "A", 69, 9, 23);
    letter(scene, art, "B", 142, 9, 23);
    g.lineStyle(2, palette.white);
    geometry(g, 410, 0, 24, 5);
    g.lineStyle(5, 0xb5dfed, 0.14);
    g.lineBetween(379, 0, 230, 0);
    g.lineStyle(2, 0xb5dfed);
    g.lineBetween(379, 0, 230, 0);
    g.lineStyle(1, 0xb5dfed, 0.7);
    g.lineBetween(236, -6, 247, -15);
    g.lineBetween(236, 6, 247, 15);
  } else if (panel.illustration === "sorceryReport") {
    alphaBrothers(scene, art, 76, -1);
    g.lineStyle(1, palette.mid);
    g.lineBetween(167, 0, 220, 0);
    g.lineBetween(220, 0, 235, -15);
    g.strokeRect(235, -35, 150, 70);
    g.lineStyle(2, palette.white);
    geometry(g, 271, 1, 20, 5);
    g.lineStyle(1, 0xb5dfed);
    g.strokeCircle(271, 1, 27);
    g.lineBetween(306, -16, 368, -16);
    g.lineBetween(306, 0, 353, 0);
    g.lineBetween(306, 16, 368, 16);
  } else if (panel.illustration === "spellSites") {
    g.lineStyle(1, palette.mid);
    g.strokeRect(26, -43, panel.width - 52, 86);
    g.lineBetween(27, 0, 689, 0);
    for (const x of [129, 285, 463, 609]) g.lineBetween(x, -42, x, 42);
    for (const [x, y] of [[60, -30], [205, 15], [326, -29], [501, 16], [637, -30]]) g.strokeRect(x, y, 28, 15);
    g.lineStyle(1, 0xb5dfed);
    for (const [x, y] of [[176, -19], [374, 20], [552, -18]]) {
      g.strokeCircle(x, y, 16);
      geometry(g, x, y, 9, 5);
    }
    for (let x = 53; x < 660; x += 19) g.lineBetween(x, 0, x + 9, 0);
  } else if (panel.illustration === "headquartersMap") {
    g.lineStyle(1, palette.mid);
    g.strokeRect(26, -43, panel.width - 52, 86);
    for (const [x, y] of [[77, -21], [77, 23], [201, 0], [322, -25], [322, 25], [422, -17], [422, 17]]) {
      g.strokeRect(x - 8, y - 8, 16, 16);
    }
    for (const [x, y, endX, endY] of [[87, -21, 191, 0], [87, 23, 191, 0], [211, 0, 312, -25],
      [211, 0, 312, 25], [332, -25, 412, -17], [332, 25, 412, 17], [432, -17, 524, 0], [432, 17, 524, 0]]) {
      g.lineBetween(x, y, endX, endY);
    }
    g.lineStyle(2, 0xb5dfed);
    g.strokeRect(535, -21, 43, 42);
    g.strokeRect(526, -30, 61, 60);
  } else if (panel.illustration === "waitingLeader") {
    g.lineBetween(26, 38, panel.width - 26, 38);
    g.lineStyle(2, palette.white);
    for (const [x, y, sides] of [[88, -23, 3], [88, 22, 0], [172, -23, 0], [172, 22, 3], [256, -23, 3], [256, 22, 4]]) {
      geometry(g, x, y, 13, sides);
    }
    heartLeader(scene, art, 387, -3);
  } else if (panel.illustration === "leaderAssault") {
    g.lineStyle(1, palette.mid);
    g.lineBetween(26, 39, panel.width - 26, 39);
    for (const y of [-24, 0, 24]) for (const x of [58, 123, 188, 253]) {
      g.lineStyle(2, palette.white);
      geometry(g, x, y, 10, y === 0 ? 0 : 3);
      g.lineStyle(1, palette.mid);
      g.lineBetween(x + 18, y - 3, x + 39, y - 3);
      g.lineBetween(x + 18, y + 3, x + 31, y + 3);
    }
    heartLeader(scene, art, 356, 0);
  } else if (panel.illustration === "leaderReport") {
    alphaBrothers(scene, art, 76, -1);
    g.lineStyle(1, palette.mid);
    g.lineBetween(168, 0, 234, 0);
    g.strokeRect(234, -37, 442, 74);
    heartLeader(scene, art, 297, 0);
    for (const [x, y, endX] of [[350, -22, 645], [350, 0, 607], [350, 22, 645]]) g.lineBetween(x, y, endX, y);
    g.lineStyle(2, palette.white);
    for (const x of [392, 472, 552]) geometry(g, x, 0, 11, 3);
  } else if (panel.illustration === "headquartersAttack") {
    alphaBrothers(scene, art, 48, -5);
    g.lineStyle(1, palette.mid);
    g.lineBetween(132, 44, 458, 44);
    g.strokePoints([{ x: 342, y: 44 }, { x: 342, y: -12 }, { x: 372, y: -12 }, { x: 372, y: -42 },
      { x: 427, y: -42 }, { x: 427, y: -12 }, { x: 455, y: -12 }, { x: 455, y: 44 }]);
    g.strokeRect(383, 10, 32, 34);
    letter(scene, art, "A", 209, 15, 20);
    letter(scene, art, "B", 265, 15, 20);
    g.lineStyle(2, palette.magic);
    g.lineBetween(299, 15, 328, 15);
    g.strokePoints([{ x: 319, y: 9 }, { x: 328, y: 15 }, { x: 319, y: 21 }]);
  } else if (panel.illustration === "icosahedronReveal") {
    g.lineStyle(1, palette.mid);
    g.lineBetween(30, 49, 620, 49);
    for (const x of [113, 165, 217, 433, 485, 537]) geometry(g, x, 29, 12, 3);
    g.lineStyle(1, palette.gold, 0.68);
    g.strokeEllipse(325, 31, 165, 22);
    g.strokeEllipse(325, 31, 198, 32);
    drawIcosahedronPortrait(g, 325, -1);
  } else if (panel.illustration === "trappedSquad") {
    g.lineStyle(1, palette.mid);
    for (const x of [40, 380]) g.lineBetween(x, -44, x, 43);
    for (const y of [-28, 0, 28]) {
      geometry(g, 76, y, 10, 3);
      geometry(g, 344, y, 10, 3);
    }
    g.lineStyle(2, palette.enemyShot, 0.82);
    for (const y of [-23, 23]) {
      g.lineBetween(99, y, 139, y);
      g.lineBetween(281, y, 321, y);
      g.strokePoints([{ x: 131, y: y - 5 }, { x: 139, y }, { x: 131, y: y + 5 }]);
      g.strokePoints([{ x: 289, y: y - 5 }, { x: 281, y }, { x: 289, y: y + 5 }]);
    }
    letter(scene, art, "A", 181, 0, 21);
    letter(scene, art, "B", 239, 0, 21);
  } else if (panel.illustration === "logisticsSupport") {
    const convoy = [[64, 18], [137, 18], [101, -34], [174, -34]];
    g.lineStyle(1, palette.mid);
    g.lineBetween(26, 45, 690, 45);
    g.lineStyle(2, palette.gold, 0.78);
    g.strokePoints([{ x: 170, y: 18 }, { x: 268, y: 18 }, { x: 338, y: 0 }, { x: 453, y: 0 }]);
    g.strokePoints([{ x: 207, y: -34 }, { x: 268, y: -34 }, { x: 338, y: 0 }]);
    g.strokePoints([{ x: 442, y: -8 }, { x: 453, y: 0 }, { x: 442, y: 8 }]);
    for (const [x, y] of convoy) {
      g.strokeCircle(x, y, 26);
      letter(scene, art, "X", x, y, 19);
    }
    letter(scene, art, "B", 504, 0, 22);
    letter(scene, art, "D", 574, 0, 22);
    letter(scene, art, "A", 644, 0, 22);
  } else if (panel.illustration === "neutralDomain") {
    g.lineStyle(1, palette.mid);
    g.strokePoints([{ x: 116, y: -29 }, { x: 247, y: -41 }, { x: 331, y: -29 },
      { x: 442, y: -39 }, { x: 592, y: -24 }, { x: 563, y: 31 }, { x: 384, y: 41 },
      { x: 279, y: 24 }, { x: 154, y: 36 }], true);
    g.strokePoints([{ x: 55, y: 17 }, { x: 188, y: 17 }, { x: 287, y: -6 }, { x: 434, y: 16 }, { x: 566, y: -10 }]);
    for (const [x, y] of [[184, -12], [322, 13], [459, -14], [528, 13]]) {
      g.fillStyle(palette.black).fillRect(x - 8, y - 8, 16, 16);
      g.strokeRect(x - 8, y - 8, 16, 16);
    }
  } else if (panel.illustration === "changedBanners") {
    g.lineStyle(1, palette.mid);
    g.lineBetween(28, 43, 458, 43);
    for (const [x, changed] of [[90, false], [240, true], [389, true]] as const) {
      g.strokeRect(x - 34, 12, 68, 31);
      g.lineBetween(x, -40, x, 12);
      g.lineStyle(1, changed ? palette.enemyShot : palette.mid);
      g.strokePoints([{ x, y: -38 }, { x: x + 44, y: -38 }, { x: x + 35, y: -25 },
        { x: x + 44, y: -12 }, { x, y: -12 }]);
      if (changed) geometry(g, x + 18, -24, 8, 3);
      g.lineStyle(1, palette.mid);
    }
  } else if (panel.illustration === "axiomOrders") {
    alphaBrothers(scene, art, 65, -3);
    g.lineStyle(1, palette.mid);
    g.lineBetween(153, 0, 205, 0);
    g.strokeRect(205, -37, 181, 74);
    g.strokeRect(311, -9, 18, 18);
    g.lineStyle(2, palette.enemyShot);
    geometry(g, 254, 0, 10, 3);
    g.strokeCircle(254, 0, 19);
    geometry(g, 358, 0, 10, 3);
    g.strokeCircle(358, 0, 19);
  } else if (panel.illustration === "enterSymbolDomain") {
    g.lineStyle(1, palette.mid);
    g.lineBetween(26, 44, 690, 44);
    g.lineBetween(271, 44, 462, -21);
    g.lineBetween(429, 44, 522, -21);
    g.strokePoints([{ x: 303, y: 30 }, { x: 303, y: -37 }, { x: 411, y: -37 }, { x: 411, y: -1 }]);
    letter(scene, art, "A", 85, 14, 21);
    letter(scene, art, "B", 150, 14, 21);
    for (const [kind, x, y, opacity] of [["tilde", 526, 20, 0.64], ["equals", 598, -8, 0.85], ["tilde", 655, 16, 0.45]] as const) {
      art.add(createEnemyShape(scene, kind).setPosition(x, y).setAlpha(opacity).setScale(0.85).setName(`story-symbol-${kind}`));
    }
  } else if (panel.illustration === "delTrace") {
    letter(scene, art, "A", 87, 6, 21);
    letter(scene, art, "B", 146, 6, 21);
    g.lineStyle(1, palette.mid);
    g.strokeRect(211, -41, 398, 82);
    for (const [x, y, endX, endY] of [[234, 20, 325, 20], [325, 20, 365, -17], [365, -17, 436, -17], [436, -17, 482, 5]]) {
      g.lineBetween(x, y, endX, endY);
    }
    g.lineStyle(2, palette.enemyShot);
    g.strokePoints([{ x: 500, y: 9 }, { x: 513, y: 9 }, { x: 522, y: -11 }, { x: 533, y: 20 }, { x: 547, y: 0 }, { x: 570, y: 0 }]);
  } else if (panel.illustration === "delCorruption") {
    const del = scene.add.graphics().setPosition(338, 1);
    drawDelBoss(del, 40, 1100);
    art.add(del);
    g.lineStyle(1, palette.mid);
    g.lineBetween(27, 40, 459, 40);
    g.lineStyle(2, palette.enemyShot, 0.85);
    for (const y of [-21, 0, 21]) {
      g.strokePoints([{ x: 55, y }, { x: 133, y }, { x: 155, y: y - 7 }, { x: 182, y: y + 5 }, { x: 279, y }]);
    }
    g.lineBetween(328, -18, 347, -18);
    g.lineBetween(343, 15, 368, 15);
  } else if (panel.illustration === "fallenSymbols") {
    const damaged = (kind: "tilde" | "equals", x: number, y: number) => {
      art.add(createEnemyShape(scene, kind).setPosition(x, y).setScale(0.73));
      g.strokeRect(x - 31, y - 28, 62, 51);
    };
    g.lineStyle(1, palette.mid);
    damaged("tilde", 74, -3);
    g.lineStyle(2, palette.enemyShot, 0.85);
    g.lineBetween(109, -3, 163, -3);
    damaged("equals", 203, -3);
    g.lineBetween(239, -3, 288, -3);
    damaged("tilde", 327, -3);
    g.lineStyle(1, palette.mid);
    art.add(createEnemyShape(scene, "equals").setPosition(203, 40).setScale(0.52).setAlpha(0.52));
  } else if (panel.illustration === "capitalReport") {
    g.lineStyle(1, palette.mid);
    g.strokeRect(531, -39, 137, 78);
    alphaBrothers(scene, art, 574, -1);
    letter(scene, art, "A", 86, -22, 15);
    letter(scene, art, "B", 139, -22, 15);
    art.add(createEnemyShape(scene, "tilde").setPosition(86, 30).setScale(0.61));
    art.add(createEnemyShape(scene, "equals").setPosition(139, 30).setScale(0.61));
    g.lineStyle(2, palette.magic);
    g.strokePoints([{ x: 175, y: -22 }, { x: 280, y: -22 }, { x: 347, y: 0 }, { x: 503, y: 0 }]);
    g.strokePoints([{ x: 175, y: 30 }, { x: 280, y: 30 }, { x: 347, y: 0 }]);
    g.strokePoints([{ x: 491, y: -7 }, { x: 503, y: 0 }, { x: 491, y: 7 }]);
  } else {
    g.lineBetween(26, 38, panel.width - 26, 38);
    g.lineBetween(400, 38, 540, -24);
    g.lineBetween(500, 38, 602, -24);
    letter(scene, art, "X", 90, 3);
    letter(scene, art, "B", 179, 3);
    letter(scene, art, "D", 268, 3);
    letter(scene, art, "A", 357, 3);
    g.lineStyle(1, palette.mid);
    geometry(g, 605, -11, 13, 3);
    geometry(g, 655, 6, 10, 0);
  }
  return { root, frame, content, caption };
}
