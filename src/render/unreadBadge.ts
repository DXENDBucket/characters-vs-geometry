import type Phaser from "phaser";
import { subscribeProgress } from "../progress";

export function createUnreadBadge(scene: Phaser.Scene, x: number, y: number, unread: () => boolean) {
  const badge = scene.add.text(x, y, "!", {
    fontFamily: "monospace", fontSize: "18px", fontStyle: "700", color: "#ffe49a",
    backgroundColor: "#080808", padding: { left: 2, right: 2 }
  }).setOrigin(.5).setName("encyclopedia-unread");
  const refresh = () => badge.setVisible(unread());
  refresh();
  const unsubscribe = subscribeProgress(refresh);
  badge.once("destroy", unsubscribe);
  return badge;
}
