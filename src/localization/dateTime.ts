import { getLanguage } from "../i18n";
import { languageDefinition } from "./languages";

const formatters = new Map<string, Intl.DateTimeFormat>();

export function formatDateTime(value: Date | string | number) {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) return "/";
  const { locale } = languageDefinition(getLanguage());
  let formatter = formatters.get(locale);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "medium" });
    formatters.set(locale, formatter);
  }
  return formatter.format(date);
}
