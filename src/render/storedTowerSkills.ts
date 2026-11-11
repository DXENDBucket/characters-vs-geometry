import type Phaser from "phaser";
import type { TowerState } from "../game/towerState";
import { towerBehaviorType } from "../game/towerIdentity";
import { towerSkillData } from "../data/towerAbilities";
import { FIRE_BALL_RADIUS, fireRingPoint } from "../game/fireRingRules";
import { drawFlameParticles } from "./burning";

export function createStoredSkillVisuals(scene: Phaser.Scene) {
  const views = new Map<TowerState, { graphic: Phaser.GameObjects.Graphics; label: Phaser.GameObjects.Text }>();
  const seen = new Set<TowerState>();
  const remove = (tower: TowerState) => {
    const view = views.get(tower); view?.graphic.destroy(); view?.label.destroy(); views.delete(tower);
  };
  return {
    cleanup() {
      for (const tower of views.keys()) if (!seen.has(tower) || !tower.inPlay || tower.nullified ||
        (!tower.fireRing && !towerSkillData(towerBehaviorType(tower))?.maxCharges)) remove(tower);
      seen.clear();
    },
    sync(tower: TowerState, time: number) {
      if (!tower.inPlay || tower.nullified) { remove(tower); return; }
      const data = towerSkillData(towerBehaviorType(tower));
      if (!data?.maxCharges && !tower.fireRing) { remove(tower); return; }
      seen.add(tower);
      let view = views.get(tower);
      if (!view) {
        view = { graphic: scene.add.graphics().setDepth(110).setName("fire-ring"),
          label: scene.add.text(0, 0, "", { fontFamily: "monospace", fontSize: "13px", color: "#ffd080",
            stroke: "#000000", strokeThickness: 3 }).setOrigin(.5).setDepth(111).setName("skill-charges") };
        views.set(tower, view);
      }
      view.label.setVisible(!!data?.maxCharges).setPosition(tower.x + 25, tower.y - 27);
      if (data?.maxCharges) view.label.setText(`${Math.floor((tower.skills[data.stateKey]?.sp ?? 0) / data.cost)}/${data.maxCharges}`);
      const g = view.graphic.clear(), ring = tower.fireRing;
      if (!ring) return;
      for (let i = 0; i < ring.count; i++) {
        for (let trail = 4; trail > 0; trail--) {
          const p = fireRingPoint(ring, i, Math.max(ring.startedAt, time - trail * 35));
          g.fillStyle(0xff6828, .16 * (5 - trail) / 4).fillCircle(tower.x + p.x, tower.y + p.y, 7 - trail);
        }
        const p = fireRingPoint(ring, i, time), x = tower.x + p.x, y = tower.y + p.y;
        g.fillStyle(0xff5828, .2).fillCircle(x, y, FIRE_BALL_RADIUS + 4);
        g.fillStyle(0xffa038, .95).fillCircle(x, y, FIRE_BALL_RADIUS);
        g.fillStyle(0xffedac, 1).fillCircle(x, y, 4);
        drawFlameParticles(g, x, y - 3, time + i * 103, 5, .65);
      }
    }
  };
}
