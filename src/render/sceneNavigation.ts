import type Phaser from "phaser";

const transitions = new WeakMap<Phaser.Game, HTMLDivElement>();

export function navigateToScene(scene: Phaser.Scene, key: string, data?: object) {
  const game = scene.game;
  if (transitions.has(game)) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    scene.scene.start(key, data);
    return;
  }
  const target = game.scene.getScene(key);
  if (!target) return;
  const overlay = document.createElement("div");
  overlay.className = "scene-transition";
  overlay.setAttribute("aria-hidden", "true");
  transitions.set(game, overlay);
  document.body.append(overlay);
  const blockKey = (event: KeyboardEvent) => { event.preventDefault(); event.stopImmediatePropagation(); };
  window.addEventListener("keydown", blockKey, true);
  let closed = false;
  const cleanup = () => {
    if (closed) return;
    closed = true;
    clearTimeout(timeout);
    target.events.off("create", created);
    game.events.off("postrender", reveal);
    game.events.off("destroy", cleanup);
    window.removeEventListener("keydown", blockKey, true);
    overlay.remove();
    transitions.delete(game);
  };
  const reveal = () => {
    if (closed) return;
    void overlay.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 120, easing: "ease-out", fill: "forwards"
    }).finished.then(cleanup, cleanup);
  };
  const created = () => game.events.once("postrender", reveal);
  // Retain the cover until the new page has actually rendered, including async scene loading.
  target.events.once("create", created);
  game.events.once("destroy", cleanup);
  const timeout = window.setTimeout(cleanup, 5000);
  void overlay.animate([{ opacity: 0 }, { opacity: 1 }], {
    duration: 80, easing: "ease-in", fill: "forwards"
  }).finished.then(() => {
    if (closed) return;
    if (!scene.sys.isActive() && !scene.sys.isPaused()) { cleanup(); return; }
    scene.scene.start(key, data);
  }, cleanup);
}
