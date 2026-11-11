import type { TowerCell } from "../game/towerTopology";

export interface CellBoundaryEdge { from: TowerCell; to: TowerCell }

// Shared cell-union outline: keep holes and disconnected islands, omit internal edges.
export function cellBoundaryEdges(cells: readonly TowerCell[]): CellBoundaryEdge[] {
  const unique = new Map(cells.map(cell => [`${cell.lane}:${cell.column}`, cell]));
  const edges: CellBoundaryEdge[] = [];
  for (const { lane, column } of unique.values()) {
    if (!unique.has(`${lane - 1}:${column}`)) edges.push({ from: { lane, column }, to: { lane, column: column + 1 } });
    if (!unique.has(`${lane}:${column + 1}`)) edges.push({ from: { lane, column: column + 1 }, to: { lane: lane + 1, column: column + 1 } });
    if (!unique.has(`${lane + 1}:${column}`)) edges.push({ from: { lane: lane + 1, column: column + 1 }, to: { lane: lane + 1, column } });
    if (!unique.has(`${lane}:${column - 1}`)) edges.push({ from: { lane: lane + 1, column }, to: { lane, column } });
  }
  return edges;
}
