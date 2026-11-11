export const LANGUAGES = [
  { id: "zh-CN", label: "简体中文" },
  { id: "zh-TW", label: "繁體中文" },
  { id: "en", label: "English" },
  { id: "ja", label: "日本語" }
] as const;

export type Language = typeof LANGUAGES[number]["id"];

export function isLanguage(value: unknown): value is Language {
  return LANGUAGES.some(language => language.id === value);
}

export function languageForLocale(locale: string): Language {
  const parts = locale.toLowerCase().replaceAll("_", "-").split("-");
  if (parts[0] === "ja") return "ja";
  if (parts[0] !== "zh") return "en";
  if (parts.includes("hant")) return "zh-TW";
  if (parts.includes("hans")) return "zh-CN";
  return parts.some(part => ["tw", "hk", "mo"].includes(part)) ? "zh-TW" : "zh-CN";
}
