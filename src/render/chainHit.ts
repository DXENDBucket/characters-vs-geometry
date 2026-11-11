import type Phaser from "phaser";
import type { DamageType } from "../types";
import { damageEffectColor } from "../data/damageColors";

export function makeChainHit(scene: Phaser.Scene, fromX: number, fromY: number,
  toX: number, toY: number, type: DamageType) {
  const graphic = scene.add.graphics().setDepth(110).setName("word-chain-hit");
  graphic.lineStyle(5, damageEffectColor(type), .18).lineBetween(fromX, fromY, toX, toY)
    .lineStyle(1.5, 0xffdf8b, .9).lineBetween(fromX, fromY, toX, toY)
    .lineStyle(2, damageEffectColor(type), .8).strokeCircle(toX, toY, 9);
  scene.tweens.add({ targets: graphic, alpha: 0, duration: 180, onComplete: () => graphic.destroy() });
}
