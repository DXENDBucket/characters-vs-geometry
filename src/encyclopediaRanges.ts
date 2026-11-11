import { localizedEnglish as j } from "./i18n";
import { localizedText as l } from "./i18n";
import { rangeDiagram, type RangeDefinition } from "./rangeGeometry";

export interface DetailRange extends RangeDefinition {
  caption: string;
  labelText: string;
  diagram: ReturnType<typeof rangeDiagram>;
}

const n = (value: number) => `${Number(value.toFixed(2))}`;

export function detailRange(range: RangeDefinition, caption = l("作用范围", j("Range"))): DetailRange {
  return { ...range, caption, labelText: rangeLabel(range), diagram: rangeDiagram(range.shape) };
}

export function rangeLabel(range: RangeDefinition): string {
  if (range.label) return l(range.label.zh, range.label.en);
  const s = range.shape;
  switch (s.kind) {
    case "grid": {
      const width = s.right - s.left + 1, height = s.bottom - s.top + 1;
      let text = s.left === -s.right && s.top === -s.bottom
        ? l(`自身中心 ${width}×${height}`, j("Centered {0}x{1}", [width, height]))
        : s.left === 0 && s.top === 0 && s.bottom === 0
          ? l(`本行，自身至前方 ${s.right} 格`, j("Own cell and {0} cells ahead", [s.right]))
          : l(`${height} 行，身后 ${-s.left} 格至前方 ${s.right} 格`, j("{0} lanes, {1} cells behind to {2} ahead", [height, -s.left, s.right]));
      if (s.cutCorners) text += l("，去四角", j(", corners excluded"));
      if (s.excludeSelf) text += l("，不含自身", j(", excluding self"));
      return text;
    }
    case "circle": return l(`半径 ${n(s.radius)} 格`, j("{0}-cell radius", [n(s.radius)]));
    case "rectangle": return l(`${n(s.halfWidth * 2)}×${n(s.halfHeight * 2)} 格区域`, j("{0}x{1}-cell area", [n(s.halfWidth * 2), n(s.halfHeight * 2)]));
    case "column": return l(`全列，宽 ${n(s.halfWidth * 2)} 格`, j("Entire column, {0} cells wide", [n(s.halfWidth * 2)]));
    case "row": return l(`全行，高 ${n(s.halfHeight * 2)} 格`, j("Entire row, {0} cells high", [n(s.halfHeight * 2)]));
    case "lane": return (s.halfHeight ?? 0) > 0
      ? l(`前方 ${n(Math.floor(s.halfHeight!) * 2 + 1)} 行，至场地边界`, j("{0} forward lanes to the board edge", [n(Math.floor(s.halfHeight!) * 2 + 1)]))
      : l("本行前方，至场地边界", j("Forward lane to the board edge"));
    case "fan": return s.direction === "right" ? l("前方扇形，至场地边界", j("Forward fan to the board edge"))
      : s.direction === "up" ? l("向上扇形，至场地边界", j("Upward fan to the board edge")) : l("向下扇形，至场地边界", j("Downward fan to the board edge"));
    case "global": return l("全场", j("Entire battlefield"));
    case "cells": return l(`${s.cells.length} 个指定格`, j("{0} specified cells", [s.cells.length]));
    case "nonSpatial": return l("无空间范围", j("Non-spatial"));
  }
}
