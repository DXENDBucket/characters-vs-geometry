import { createElement, Trophy, X } from "lucide";
import { achievementProgress, onAchievementsEarned } from "../achievements";
import { achievementText } from "../achievementText";
import { playUiClick } from "../audio/player";
import { t } from "../i18n";

function icon(id: string) {
  const img = document.createElement("img");
  img.src = new URL("achievements/" + id + ".png", document.baseURI).href;
  img.alt = "";
  return img;
}

export function watchAchievements() {
  onAchievementsEarned(earned => {
    // Steam displays its own overlay for unlocks.
    if (window.charsetDesktop?.identity.mode === "steam") return;
    const toast = document.createElement("div");
    toast.className = "achievement-toast";
    toast.setAttribute("role", "status");
    toast.append(icon(earned[0].id), t("achievement.unlocked") + ": " + earned.map(a => achievementText(a).name).join(" / "));
    document.body.append(toast);
    setTimeout(() => toast.remove(), 4200);
  });
}

export class AchievementMenu {
  private readonly backdrop = document.createElement("div");
  private readonly grid = document.createElement("div");

  constructor(private readonly close: () => void) {
    const entries = achievementProgress();
    const panel = document.createElement("section");
    panel.className = "pause-menu achievement-menu";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", t("achievement.title"));
    panel.setAttribute("aria-modal", "true");
    this.backdrop.className = "pause-menu-backdrop";
    this.backdrop.append(panel);
    const title = document.createElement("h2");
    const count = document.createElement("span");
    count.textContent = entries.filter(e => e.earned).length + " / " + entries.length;
    const back = document.createElement("button");
    back.type = "button";
    back.title = t("button.back");
    back.setAttribute("aria-label", back.title);
    back.append(createElement(X));
    back.onclick = () => { playUiClick(); close(); };
    title.append(createElement(Trophy), t("achievement.title"), count, back);
    this.grid.className = "achievement-grid";
    const details = document.createElement("div");
    details.className = "achievement-details";
    details.setAttribute("aria-live", "polite");
    const name = document.createElement("strong"), progress = document.createElement("span");
    const text = document.createElement("p"), preview = icon(entries[0].id);
    details.append(preview, name, progress, text);
    panel.append(title, this.grid, details);
    const buttons = entries.map(entry => {
      const button = document.createElement("button");
      button.type = "button";
      const copy = achievementText(entry);
      button.setAttribute("aria-label", copy.name);
      button.classList.toggle("earned", entry.earned);
      button.append(icon(entry.id));
      const select = () => {
        for (const item of buttons) item.setAttribute("aria-pressed", String(item === button));
        preview.src = button.querySelector("img")!.src;
        name.textContent = copy.name;
        text.textContent = copy.description;
        progress.textContent = entry.earned ? t("achievement.unlocked") :
          entry.total === 1 ? t("achievement.locked") : entry.count + " / " + entry.total;
        details.classList.toggle("earned", entry.earned);
      };
      button.onfocus = button.onpointerenter = button.onclick = select;
      this.grid.append(button);
      return button;
    });
    document.body.append(this.backdrop);
    window.addEventListener("keydown", this.handleKey, true);
    buttons[0].focus({ preventScroll: true });
  }

  destroy() {
    window.removeEventListener("keydown", this.handleKey, true);
    this.backdrop.remove();
  }

  private readonly handleKey = (event: KeyboardEvent) => {
    event.stopImmediatePropagation();
    if (event.code === "Escape") { this.close(); return; }
    const tab = event.code === "Tab";
    const items = [...(tab ? this.backdrop : this.grid).querySelectorAll("button")];
    const columns = getComputedStyle(this.grid).gridTemplateColumns.split(" ").length;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: columns, ArrowUp: -columns, Tab: event.shiftKey ? -1 : 1 }[event.code];
    if (!step) return;
    event.preventDefault();
    const current = items.findIndex(item => item === document.activeElement);
    items[(current + step + items.length) % items.length].focus();
  };
}
