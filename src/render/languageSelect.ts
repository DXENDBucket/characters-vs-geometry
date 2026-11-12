import type Phaser from "phaser";
import { getLanguage, t } from "../i18n";
import { isLanguage, LANGUAGES, type Language } from "../localization/languages";

export function createLanguageSelect(scene: Phaser.Scene, onChange: (language: Language) => void) {
  const select = document.createElement("select");
  select.id = "charset-language";
  select.className = "language-select";
  select.setAttribute("aria-label", t("settings.language"));
  for (const language of LANGUAGES) {
    const option = document.createElement("option");
    option.lang = language.id;
    option.value = language.id; option.textContent = language.label;
    select.append(option);
  }
  select.value = getLanguage();
  select.addEventListener("change", () => {
    if (isLanguage(select.value)) onChange(select.value);
  });
  // Native select keyboard navigation must not become a keybinding or close Settings.
  select.addEventListener("keydown", event => event.stopPropagation());
  document.body.append(select);
  const layout = () => {
    const rect = scene.game.canvas.getBoundingClientRect();
    const sx = rect.width / scene.scale.width, sy = rect.height / scene.scale.height;
    select.style.left = `${rect.left + 66 * sx}px`;
    select.style.top = `${rect.top + 187 * sy}px`;
    select.style.transform = `scale(${sx}, ${sy})`;
  };
  layout();
  scene.events.on("postupdate", layout);
  scene.events.once("shutdown", () => { scene.events.off("postupdate", layout); select.remove(); });
}
