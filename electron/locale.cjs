const LANGUAGE_KEY = "characters-vs-geometry-language";
const messages = {
  en: require("../src/localization/catalogs/en/desktop.json"),
  "zh-CN": require("../src/localization/catalogs/zh-CN/desktop.json"),
  "zh-TW": require("../src/localization/catalogs/zh-TW/desktop.json"),
  ja: require("../src/localization/catalogs/ja/desktop.json")
};

function createDesktopLocale(systemLocale) {
  const parts = String(systemLocale).toLowerCase().replaceAll("_", "-").split("-");
  const fallback = parts[0] === "ja" ? "ja" : parts[0] !== "zh" ? "en" : parts.includes("hant") ? "zh-TW" : parts.includes("hans") ? "zh-CN"
    : parts.some(part => ["tw", "hk", "mo"].includes(part)) ? "zh-TW" : "zh-CN";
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
    text(key) { return messages[language][`desktop.${key}`] ?? messages.en[`desktop.${key}`] ?? key; }
  };
}
module.exports = { createDesktopLocale };
