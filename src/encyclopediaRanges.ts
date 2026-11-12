import { t } from "./i18n";
import { rangeDiagram, type RangeDefinition } from "./rangeGeometry";

export interface DetailRange extends RangeDefinition {
  caption: string;
  labelText: string;
  diagram: ReturnType<typeof rangeDiagram>;
}

const n = (value: number) => `${Number(value.toFixed(2))}`;

export function detailRange(range: RangeDefinition, caption = t("ranges.range")): DetailRange {
  return { ...range, caption, labelText: rangeLabel(range), diagram: rangeDiagram(range.shape) };
}

export function rangeLabel(range: RangeDefinition): string {
  if (range.labelKey) return t(range.labelKey);
  const s = range.shape;
  switch (s.kind) {
    case "grid": {
      const width = s.right - s.left + 1, height = s.bottom - s.top + 1;
      let text = s.left === -s.right && s.top === -s.bottom
        ? t("ranges.centered0X1", { width: width, height: height })
        : s.left === 0 && s.top === 0 && s.bottom === 0
          ? t("ranges.ownCellAnd0CellsAhead", { right: s.right })
          : t("ranges.0Lanes1CellsBehindTo2", { height: height, left: -s.left, right: s.right });
      if (s.cutCorners) text += t("ranges.cornersExcluded");
      if (s.excludeSelf) text += t("ranges.excludingSelf");
      return text;
    }
    case "circle": return t("ranges.0CellRadius", { radius: n(s.radius) });
    case "rectangle": return t("ranges.0X1CellArea", { value: n(s.halfWidth * 2), value2: n(s.halfHeight * 2) });
    case "column": return t("ranges.entireColumn0CellsWide", { value: n(s.halfWidth * 2) });
    case "row": return t("ranges.entireRow0CellsHigh", { value: n(s.halfHeight * 2) });
    case "lane": return (s.halfHeight ?? 0) > 0
      ? t("ranges.0ForwardLanesToTheBoardEdge", { value: n(Math.floor(s.halfHeight!) * 2 + 1) })
      : t("ranges.forwardLaneToTheBoardEdge");
    case "fan": return s.direction === "right" ? t("ranges.forwardFanToTheBoardEdge")
      : s.direction === "up" ? t("ranges.upwardFanToTheBoardEdge") : t("ranges.downwardFanToTheBoardEdge");
    case "global": return t("ranges.entireBattlefield");
    case "cells": return t("ranges.0SpecifiedCells", { length: s.cells.length });
    case "nonSpatial": return t("ranges.nonSpatial");
  }
}
