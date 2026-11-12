import { gameStorage } from "./storage";
import { DEFAULT_LANGUAGE, LANGUAGES, isLanguage, languageDefinition, languageForLocale, type Language } from "./localization/languages";
import { messageCatalogs, catalogOverrides, type MessageKey } from "./localization/catalogs";
import { traditionalChinese } from "./localization/traditionalChinese";
export type { Language } from "./localization/languages";
export type { MessageKey } from "./localization/catalogs";
export { DAMAGE_SYMBOLS, EFFECT_SYMBOLS } from "./data/symbols";

const STORAGE_KEY = "characters-vs-geometry-language";

export function getLanguage(): Language {
  const stored = gameStorage().getItem(STORAGE_KEY);
  return isLanguage(stored) ? stored : languageForLocale(navigator.language);
}

export function toggleLanguage() {
  const index = LANGUAGES.findIndex(language => language.id === getLanguage());
  return setLanguage(LANGUAGES[(index + 1) % LANGUAGES.length].id);
}

export function setLanguage(language: Language) {
  if (!isLanguage(language)) throw new Error("Invalid language");
  gameStorage().setItem(STORAGE_KEY, language);
  if (typeof document !== "undefined") document.documentElement.lang = language;
  void syncDesktopLanguage();
  return language;
}

export async function syncDesktopLanguage() {
  try { await window.charsetDesktop?.setLanguage?.(getLanguage()); }
  catch (error) { console.warn("Could not synchronize desktop language", error); }
}

export function t(key: MessageKey, params: Record<string, string | number> = {}) {
  const language = getLanguage();
  const source = messageCatalogs[language][key] ?? messageCatalogs[DEFAULT_LANGUAGE][key] ?? key;
  // Convert before interpolation and substitute once, keeping user input untouched.
  const template = languageDefinition(language).conversion === "traditionalChinese" && !Object.hasOwn(catalogOverrides[language], key)
    ? traditionalChinese(source) : source;
  return template.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    Object.hasOwn(params, name) ? String(params[name]) : placeholder);
}

export function hasTranslation(key: string): key is MessageKey {
  return Object.hasOwn(messageCatalogs.en, key);
}

export function tDynamic(key: string, params: Record<string, string | number> = {}) {
  return hasTranslation(key) ? t(key, params) : key;
}
