import type { MessageKey } from "../i18n";

export interface StoryPanel {
  illustration: "briefing" | "incursion" | "will" | "departure";
  caption: MessageKey;
  x: number;
  y: number;
  width: number;
  height: number;
}

export const campaignOpening = {
  title: "story.opening.title" as MessageKey,
  panels: [
    { illustration: "briefing", caption: "story.opening.order", x: 64, y: 132, width: 650, height: 230 },
    { illustration: "incursion", caption: "story.opening.history", x: 730, y: 132, width: 486, height: 230 },
    { illustration: "will", caption: "story.opening.belief", x: 64, y: 378, width: 420, height: 250 },
    { illustration: "departure", caption: "story.opening.departure", x: 500, y: 378, width: 716, height: 250 }
  ] satisfies StoryPanel[]
};

export function hasCampaignOpening(levelId: string) {
  return levelId === "1-1";
}
