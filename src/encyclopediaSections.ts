import { t } from "./i18n";
import type { MessageKey } from "./i18n";
import type { DetailRange } from "./encyclopediaRanges";

export interface DetailField { label: string; value: string }
export interface DetailSection {
  title: string;
  tag: string;
  tone: "attack" | "skill" | "aura" | "passive";
  fields: DetailField[];
  description?: string;
  ranges?: DetailRange[];
}

const sectionOrder: Record<DetailSection["tone"], number> = { attack: 0, passive: 1, aura: 1, skill: 2 };

export function sortDetailSections(sections: readonly DetailSection[]): DetailSection[] {
  return [...sections].sort((a, b) => sectionOrder[a.tone] - sectionOrder[b.tone]);
}

export const detailNumber = (value: number) => `${Number(value.toFixed(2))}`;
export const detailField = (key: MessageKey, value: string): DetailField => ({ label: t(key), value });
export const detailSeconds = (ms: number) => `${detailNumber(ms / 1000)}s`;

export function detailSupplement(primary: string, supplement: string) {
  return t("format.supplement", { primary, supplement });
}

export function detailAttackSpeed(speed: number, interval: number) {
  return detailSupplement(detailNumber(speed), t("common.attackInterval", { interval: detailSeconds(interval) }));
}

export function skillChargeFields(skill: { initial: number; max: number; cost: number; regen: number; duration: number; pause: boolean }): DetailField[] {
  return [
    detailField("common.initialSp", `${skill.initial}`),
    detailField("common.costMaxSp", `${skill.cost} / ${skill.max}`),
    detailField("common.recovery", t("common.autoRecovery", { regen: detailNumber(skill.regen) })),
    detailField("common.duration", skill.duration ? detailSeconds(skill.duration) : t("common.instant")),
    detailField("common.whileActive", skill.pause ? t("common.paused") : t("common.continues"))
  ];
}
