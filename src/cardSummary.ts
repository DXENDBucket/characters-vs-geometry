import { tDynamic } from "./i18n";
import { deploymentCardId } from "./game/cardIdentity";
import type { CardDefinition } from "./types";

// Numeric/symbol-only summaries are language-neutral. Imitators use their source's summary.
export function cardSummary(card: CardDefinition) {
  const key = `cardSummary.${deploymentCardId(card.id)}`;
  const translated = tDynamic(key);
  return translated === key ? card.stats : translated;
}
