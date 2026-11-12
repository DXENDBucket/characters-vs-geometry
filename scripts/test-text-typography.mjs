import assert from "node:assert/strict";
import { test } from "node:test";
import { createTypeScriptLoader } from "./helpers/load-typescript.mjs";

const { contentFontFamily, installContentFont, CYRILLIC_UI_FONT } = createTypeScriptLoader()("src/render/textTypography.ts");

test("Cyrillic prose uses proportional type without changing character artwork or other scripts", () => {
  for (const value of ["СПРАВОЧНИК", "Очки навыка (ОН)", ["АТК 400", "FIRE / 10%"]]) {
    assert.equal(contentFontFamily(value, "monospace"), CYRILLIC_UI_FONT);
  }
  for (const value of ["Charset", "A", "x", "@", "123", "DEL", "字里行间", "日本語", "", ["A", "B"]]) {
    assert.equal(contentFontFamily(value, "monospace"), "monospace");
  }
  assert.equal(contentFontFamily("ДЕЛ", "Georgia, serif"), "Georgia, serif");
});

test("reused labels change font with their text, preserve chaining and avoid repeated font updates", () => {
  const changes = [];
  const label = {
    text: "", style: { fontFamily: "monospace" },
    setFontFamily(value) { this.style.fontFamily = value; changes.push(value); return this; },
    setText(value) { this.text = Array.isArray(value) ? value.join("\n") : value; return this; }
  };
  installContentFont(label);
  const setter = label.setText;
  installContentFont(label);
  assert.equal(label.setText, setter);
  assert.equal(label.setText("Настройки"), label);
  label.setText("Настройки"); label.setText("ОЗ 500");
  assert.deepEqual(changes, [CYRILLIC_UI_FONT]);
  label.setText("SETTINGS");
  assert.equal(label.style.fontFamily, "monospace");
  label.setText(["Сила", "FIRE"]);
  assert.equal(label.text, "Сила\nFIRE");
  assert.equal(label.style.fontFamily, CYRILLIC_UI_FONT);
});

test("labels created with Cyrillic are adapted immediately, custom font families are untouched", () => {
  const label = {
    text: "Продолжить", style: { fontFamily: "monospace" },
    setFontFamily(value) { this.style.fontFamily = value; return this; },
    setText(value) { this.text = value; return this; }
  };
  installContentFont(label);
  assert.equal(label.style.fontFamily, CYRILLIC_UI_FONT);
  const custom = { ...label, style: { fontFamily: "Georgia, serif" } };
  const setter = custom.setText;
  installContentFont(custom);
  assert.equal(custom.setText, setter);
  assert.equal(custom.style.fontFamily, "Georgia, serif");
});
