import type { EncyclopediaEntry, EncyclopediaTab } from "./encyclopedia";
import { wordDefinitions } from "./data/words";
import { allCardDefinitions, cardLetterCase, type CardLetterCase } from "./registry/cardDefinitions";
import { getProgressRevision, hasReadEncyclopediaEntry, isCardUnlocked, markEncyclopediaEntryRead } from "./progress";
import { isWordDiscovered } from "./wordEncyclopedia";

let cachedRevision = -1;
let unread = new Set<string>();
let unreadCases = new Set<CardLetterCase>();
let unreadTabs = new Set<EncyclopediaTab>();

function refreshUnread() {
  const revision = getProgressRevision();
  if (cachedRevision === revision) return;
  cachedRevision = revision;
  unread = new Set(); unreadCases = new Set(); unreadTabs = new Set();
  for (const card of allCardDefinitions) {
    const id = `tower:${card.id}`;
    if (!isCardUnlocked(card.id) || hasReadEncyclopediaEntry(id)) continue;
    unread.add(id); unreadCases.add(cardLetterCase(card.id)); unreadTabs.add("towers");
  }
  for (const word of wordDefinitions) {
    const id = `word:${word.word}`;
    if (!isWordDiscovered(word.word) || hasReadEncyclopediaEntry(id)) continue;
    unread.add(id); unreadTabs.add("words");
  }
}

export function hasUnreadEncyclopedia(tab?: EncyclopediaTab, letterCase?: CardLetterCase) {
  refreshUnread();
  return letterCase ? unreadCases.has(letterCase) : tab ? unreadTabs.has(tab) : unread.size > 0;
}

export function isEncyclopediaEntryUnread(id: string) {
  refreshUnread();
  return unread.has(id);
}

export function readEncyclopediaEntry(entry: EncyclopediaEntry) {
  const id = entry.word ? `word:${entry.word}` : entry.card ? `tower:${entry.card.id}` : undefined;
  // Only visible, unlocked entries can become read, never a locked preview or a category.
  if (id && isEncyclopediaEntryUnread(id)) markEncyclopediaEntryRead(id);
}
