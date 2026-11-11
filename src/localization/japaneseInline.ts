import { encyclopediaJa } from "./ja/encyclopedia";
import { wordsJa } from "./ja/words";
import { towersJa } from "./ja/towers";
import { enemiesJa } from "./ja/enemies";
import { bossesJa } from "./ja/bosses";
import { commonJa } from "./ja/common";

export const japaneseInline: Record<string, string> = {
  ...encyclopediaJa, ...wordsJa, ...towersJa, ...enemiesJa, ...bossesJa, ...commonJa
};
