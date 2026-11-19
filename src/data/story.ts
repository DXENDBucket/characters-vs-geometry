import type { MessageKey } from "../i18n";

export interface StoryPanel {
  illustration: "briefing" | "incursion" | "will" | "departure" | "aftermath" | "regrouping" | "brothers" | "offensive"
    | "settlement" | "spellAmbush" | "sorceryReport" | "spellSites"
    | "headquartersMap" | "waitingLeader" | "leaderAssault" | "leaderReport"
    | "headquartersAttack" | "icosahedronReveal" | "trappedSquad" | "logisticsSupport"
    | "neutralDomain" | "changedBanners" | "axiomOrders" | "enterSymbolDomain"
    | "delTrace" | "delCorruption" | "fallenSymbols" | "capitalReport";
  caption: MessageKey;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface StoryDefinition {
  id: string;
  title: MessageKey;
  date?: { year: number; month: number };
  panels: StoryPanel[];
}

export const campaignOpening: StoryDefinition = {
  id: "1-ST1",
  title: "story.opening.title",
  date: { year: 3536, month: 11 },
  panels: [
    { illustration: "briefing", caption: "story.opening.order", x: 64, y: 132, width: 650, height: 230 },
    { illustration: "incursion", caption: "story.opening.history", x: 730, y: 132, width: 486, height: 230 },
    { illustration: "will", caption: "story.opening.belief", x: 64, y: 378, width: 420, height: 250 },
    { illustration: "departure", caption: "story.opening.departure", x: 500, y: 378, width: 716, height: 250 }
  ] satisfies StoryPanel[]
};

export const chapterTwoStory: StoryDefinition = {
  id: "2-ST1",
  title: "story.chapter2.title",
  date: { year: 3537, month: 1 },
  panels: [
    { illustration: "aftermath", caption: "story.chapter2.aftermath", x: 64, y: 132, width: 650, height: 230 },
    { illustration: "regrouping", caption: "story.chapter2.regrouping", x: 730, y: 132, width: 486, height: 230 },
    { illustration: "brothers", caption: "story.chapter2.report", x: 64, y: 378, width: 420, height: 250 },
    { illustration: "offensive", caption: "story.chapter2.orders", x: 500, y: 378, width: 716, height: 250 }
  ]
};

export const chapterThreeStory: StoryDefinition = {
  id: "3-ST1",
  title: "story.chapter3.title",
  date: { year: 3537, month: 3 },
  panels: [
    { illustration: "settlement", caption: "story.chapter3.arrival", x: 64, y: 132, width: 650, height: 230 },
    { illustration: "spellAmbush", caption: "story.chapter3.ambush", x: 730, y: 132, width: 486, height: 230 },
    { illustration: "sorceryReport", caption: "story.chapter3.report", x: 64, y: 378, width: 420, height: 250 },
    { illustration: "spellSites", caption: "story.chapter3.orders", x: 500, y: 378, width: 716, height: 250 }
  ]
};

export const chapterFourStory: StoryDefinition = {
  id: "4-ST1",
  title: "story.chapter4.title",
  date: { year: 3537, month: 6 },
  panels: [
    { illustration: "headquartersMap", caption: "story.chapter4.approach", x: 64, y: 132, width: 650, height: 230 },
    { illustration: "waitingLeader", caption: "story.chapter4.elite", x: 730, y: 132, width: 486, height: 230 },
    { illustration: "leaderAssault", caption: "story.chapter4.assault", x: 64, y: 378, width: 420, height: 250 },
    { illustration: "leaderReport", caption: "story.chapter4.report", x: 500, y: 378, width: 716, height: 250 }
  ]
};

export const chapterFiveStory: StoryDefinition = {
  id: "5-ST1",
  title: "story.chapter5.title",
  date: { year: 3537, month: 10 },
  panels: [
    { illustration: "headquartersAttack", caption: "story.chapter5.attack", x: 64, y: 132, width: 486, height: 230 },
    { illustration: "icosahedronReveal", caption: "story.chapter5.general", x: 566, y: 132, width: 650, height: 230 },
    { illustration: "trappedSquad", caption: "story.chapter5.trapped", x: 64, y: 378, width: 420, height: 250 },
    { illustration: "logisticsSupport", caption: "story.chapter5.logistics", x: 500, y: 378, width: 716, height: 250 }
  ]
};

export const symbolDomainOpening: StoryDefinition = {
  id: "AE-ST1",
  title: "chapter.AE",
  date: { year: 3538, month: 6 },
  panels: [
    { illustration: "neutralDomain", caption: "story.symbolDomain.neutral", x: 64, y: 132, width: 650, height: 230 },
    { illustration: "changedBanners", caption: "story.symbolDomain.allegiance", x: 730, y: 132, width: 486, height: 230 },
    { illustration: "axiomOrders", caption: "story.symbolDomain.orders", x: 64, y: 378, width: 420, height: 250 },
    { illustration: "enterSymbolDomain", caption: "story.symbolDomain.entry", x: 500, y: 378, width: 716, height: 250 }
  ]
};

export const symbolCapitalStory: StoryDefinition = {
  id: "AE-EX-ST1",
  title: "story.symbolCapital.title",
  panels: [
    { illustration: "delTrace", caption: "story.symbolCapital.trace", x: 64, y: 132, width: 650, height: 230 },
    { illustration: "delCorruption", caption: "story.symbolCapital.corruption", x: 730, y: 132, width: 486, height: 230 },
    { illustration: "fallenSymbols", caption: "story.symbolCapital.fall", x: 64, y: 378, width: 420, height: 250 },
    { illustration: "capitalReport", caption: "story.symbolCapital.report", x: 500, y: 378, width: 716, height: 250 }
  ]
};

export const storyDefinitions = {
  campaignOpening, chapterTwo: chapterTwoStory, chapterThree: chapterThreeStory,
  chapterFour: chapterFourStory, chapterFive: chapterFiveStory, symbolDomainOpening, symbolCapitalStory
};
