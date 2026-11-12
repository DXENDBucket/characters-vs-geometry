import { languageRegistry } from "./registeredLanguages";

export type Language = typeof languageRegistry.languages[number]["id"];
export interface LanguageDefinition {
  id: Language;
  label: string;
  locale: string;
  inherits?: Language;
  conversion?: "traditionalChinese";
  matches: readonly { pattern: string; priority: number }[];
}
export const LANGUAGES: readonly LanguageDefinition[] = languageRegistry.languages;
export const DEFAULT_LANGUAGE: Language = languageRegistry.defaultLanguage;
const localeRules = LANGUAGES.flatMap(language => language.matches.map(match => ({
  language: language.id, priority: match.priority, pattern: new RegExp(match.pattern)
}))).sort((a, b) => b.priority - a.priority);

export function isLanguage(value: unknown): value is Language {
  return LANGUAGES.some(language => language.id === value);
}

export function languageForLocale(locale: string): Language {
  const normalized = locale.toLowerCase().replaceAll("_", "-");
  return localeRules.find(rule => rule.pattern.test(normalized))?.language ?? DEFAULT_LANGUAGE;
}

export function languageDefinition(language: Language): LanguageDefinition {
  return LANGUAGES.find(definition => definition.id === language)!;
}
