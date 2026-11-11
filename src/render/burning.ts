import type Phaser from "phaser";
import type { CubeBoss, Enemy, Tower } from "../types";
import { forEachBossPart } from "../game/unitGeometry";

const graphics = new WeakMap<Phaser.Scene, Phaser.GameObjects.Graphics>();

export function makeBurningSpread(scene: Phaser.Scene, x: number, y: number, radius: number) {
  const graphic = scene.add.graphics().setDepth(19).setName("burning-spread").setPosition(x, y);
  scene.tweens.addCounter({ from: 0, to: 1, duration: 480,
    onUpdate: tween => {
      const progress = tween.getValue() ?? 0, alpha = 1 - progress;
      graphic.clear().fillStyle(0xff793b, alpha * .1).fillCircle(0, 0, radius)
        .lineStyle(3, 0xffac62, alpha * .95).strokeCircle(0, 0, radius)
        .lineStyle(1.5, 0xffdf9b, alpha * .65).strokeCircle(0, 0, radius * Math.min(1, progress * 3));
    }, onComplete: () => graphic.destroy()
  });
}

export function syncBurningVisuals(scene: Phaser.Scene, towers: Tower[], enemies: Enemy[], boss: CubeBoss | null, time: number) {
  let graphic = graphics.get(scene);
  const draw = (unit: Tower | Enemy | CubeBoss) => {
    if (!("rank" in unit) && (!unit.inPlay || ("nullified" in unit && unit.nullified))) return;
    if (!unit.statusEffects.some(effect => effect.name === "burning" && effect.expiresAt > time)) return;
    if (!graphic) {
      graphic = scene.add.graphics().setDepth(20).setName("burning-particles");
      graphics.set(scene, graphic);
      scene.events.once("shutdown", () => graphics.delete(scene));
    }
    // Fixed particle budget per unit; visual motion never consumes battle RNG.
    const x = unit.body.x, y = unit.body.y;
    for (let index = 0; index < 5; index++) {
      const phase = (time / 850 + index / 5) % 1;
      const px = x + (index - 2) * 8 + Math.sin(phase * 6 + index) * 3;
      const py = y + 18 - phase * 48;
      const size = 2 + (1 - phase) * 2;
      graphic.fillStyle(index % 2 ? 0xffc468 : 0xff793b, Math.sin(phase * Math.PI) * .85)
        .fillRect(px - size / 2, py - size / 2, size, size);
    }
  };
  graphic?.clear();
  for (const tower of towers) draw(tower);
  for (const enemy of enemies) draw(enemy);
  forEachBossPart(boss, draw);
}
