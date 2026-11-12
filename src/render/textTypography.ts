import type Phaser from "phaser";

export const CYRILLIC_UI_FONT = "Arial, sans-serif";
const installed = new WeakSet<Phaser.GameObjects.Text>();

export function contentFontFamily(value: string | string[], originalFamily: string) {
  const content = Array.isArray(value) ? value.join("\n") : value;
  return originalFamily === "monospace" && /\p{Script=Cyrillic}/u.test(content)
    ? CYRILLIC_UI_FONT : originalFamily;
}

/** Keep character artwork monospaced, including when a reused label changes language. */
export function installContentFont(text: Phaser.GameObjects.Text) {
  if (installed.has(text) || text.style.fontFamily !== "monospace") return;
  installed.add(text);
  const originalFamily = text.style.fontFamily;
  const applyFont = (value: string | string[]) => {
    const family = contentFontFamily(value, originalFamily);
    if (text.style.fontFamily !== family) text.setFontFamily(family);
  };
  const setText = text.setText;
  text.setText = function (value) {
    if (value !== this.text) applyFont(value);
    return setText.call(this, value);
  };
  applyFont(text.text);
}
