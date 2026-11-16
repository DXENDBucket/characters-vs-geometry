import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createTypeScriptLoader } from "./helpers/load-typescript.mjs";

const { campaignOpening, hasCampaignOpening } = createTypeScriptLoader()("src/data/story.ts");

test("the opening is only attached to the first main-story operation", () => {
  assert(hasCampaignOpening("1-1"));
  for (const id of ["0-1", "1-T1", "1-2", "2-1", "IF-1", "AE-1"]) assert(!hasCampaignOpening(id));
});

test("comic panels stay within the page and do not overlap", () => {
  assert.equal(campaignOpening.panels.length, 4);
  for (const a of campaignOpening.panels) {
    assert(a.x >= 64 && a.y >= 132);
    assert(a.x + a.width <= 1216 && a.y + a.height <= 628);
    for (const b of campaignOpening.panels) {
      if (a === b) continue;
      assert(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y);
    }
  }
});

test("all supported languages have the full opening and navigation", () => {
  const { languages } = JSON.parse(readFileSync("src/localization/languageRegistry.json", "utf8"));
  for (const language of languages.filter(language => !language.inherits)) {
    const messages = JSON.parse(readFileSync(`src/localization/catalogs/${language.id}/story.json`, "utf8"));
    for (const key of [campaignOpening.title, ...campaignOpening.panels.map(panel => panel.caption),
      "story.skip", "story.previous", "story.next", "story.start"]) assert(messages[key]?.trim(), `${language.id}: ${key}`);
  }
});
