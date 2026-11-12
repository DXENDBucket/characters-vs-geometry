const LANGUAGE_KEY = "characters-vs-geometry-language";
const registry = require("../src/localization/languageRegistry.json");
const messages = Object.fromEntries(registry.languages.map(language => [language.id,
  require(`../src/localization/catalogs/${language.id}/desktop.json`)
]));
const localeRules = registry.languages.flatMap(language => language.matches.map(match => ({
  language: language.id, priority: match.priority, pattern: new RegExp(match.pattern)
}))).sort((a, b) => b.priority - a.priority);

function createDesktopLocale(systemLocale) {
  const normalized = String(systemLocale).toLowerCase().replaceAll("_", "-");
  const fallback = localeRules.find(rule => rule.pattern.test(normalized))?.language ?? registry.defaultLanguage;
  let language = fallback;
  return {
    setLanguage(value) {
      if (typeof value !== "string" || !Object.hasOwn(messages, value)) throw new Error("Invalid language");
      language = value;
    },
    fromProfile(entries) {
      const value = entries?.[LANGUAGE_KEY];
      language = typeof value === "string" && Object.hasOwn(messages, value) ? value : fallback;
    },
    text(key) { return messages[language][`desktop.${key}`] ?? messages[registry.defaultLanguage][`desktop.${key}`] ?? key; }
  };
}
module.exports = { createDesktopLocale };
