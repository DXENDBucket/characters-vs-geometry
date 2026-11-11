import type { CardId, Tower } from "../types";
import type { TowerState } from "./towerState";
import { deploymentCardId } from "./cardIdentity";

const key = (lane: number, column: number) => `${lane}:${column}`;
export const isTowerShellType = (type: unknown): type is "()" | "[]" => type === "()" || type === "[]";
export const isParenthesisTower = (tower: Pick<Tower, "type">) => isTowerShellType(tower.type);
export const isTowerOverlayType = (type: unknown) => isTowerShellType(type) || type === "^";
export const towerPlacementLayer = (type: unknown) => type === "^" ? "amplifier" : isTowerShellType(type) ? "shell" : "main";
const sameCell = (a: TowerState, b: TowerState) => a.lane === b.lane && a.column === b.column;

export function towerDamageReceiver(tower: Tower): Tower;
export function towerDamageReceiver(tower: TowerState): TowerState;
export function towerDamageReceiver(tower: TowerState) {
  const guard = tower.parenthesisGuard;
  return guard?.inPlay && sameCell(tower, guard) ? guard : tower;
}

export function parenthesisInner(tower: Tower): Tower | undefined;
export function parenthesisInner(tower: TowerState): TowerState | undefined;
export function parenthesisInner(tower: TowerState) {
  const inner = tower.parenthesisInner;
  return inner?.inPlay && sameCell(tower, inner) ? inner : undefined;
}

export function towerCellMembers<T extends TowerState>(tower: T | undefined): T[] {
  if (!tower) return [];
  if (tower.cellMembers) return tower.cellMembers.filter(member => member.inPlay && sameCell(tower, member)) as T[];
  const inner = parenthesisInner(tower), guard = towerDamageReceiver(tower);
  return (inner ? [inner, tower] : guard !== tower ? [tower, guard] : [tower]) as T[];
}

// Keep the ordinary tower as the cell representative so skills, pipes and friendly
// adjacency continue to find it. The protective layer redirects damage separately.
export function syncTowerOccupancy<T extends TowerState>(towers: T[], occupied: Map<string, T>) {
  occupied.clear();
  const cells = new Map<string, TowerState[]>();
  const add = (tower: TowerState) => {
    const cell = key(tower.lane, tower.column), members = cells.get(cell) ?? [];
    if (!members.includes(tower)) members.push(tower);
    cells.set(cell, members);
  };
  for (const tower of towers) {
    delete tower.parenthesisGuard; delete tower.parenthesisInner;
    if (!tower.inPlay || tower.transient) continue;
    add(tower);
    // NUL removes towers from the active roster, but not from their physical cell.
    for (const member of tower.cellMembers ?? []) if (member.nullified) add(member);
  }
  for (const [cell, members] of cells) {
    for (const tower of members) {
      tower.cellMembers = members;
      if (tower.type === "^" && members.some(member => member !== tower)) tower.amplifierActivated = true;
    }
    const active = members.filter(member => member.inPlay);
    const inner = active.find(tower => !isTowerOverlayType(tower.type));
    const guard = active.find(isParenthesisTower);
    if (inner && guard) { inner.parenthesisGuard = guard; guard.parenthesisInner = inner; }
    const representative = inner ?? guard ?? active.find(tower => tower.type === "^");
    if (representative) occupied.set(cell, representative as T);
  }
}

export function towerInPlacementLayer<T extends TowerState>(occupied: Map<string, T>, lane: number, column: number, type: CardId): T | undefined {
  const tower = occupied.get(key(lane, column));
  if (!tower) return undefined;
  if (tower.cellMembers) return towerCellMembers(tower).find(member => towerPlacementLayer(member.type) === towerPlacementLayer(deploymentCardId(type)));
  return (isTowerShellType(deploymentCardId(type)) ? (isParenthesisTower(tower) ? tower : tower.parenthesisGuard)
    : isParenthesisTower(tower) ? parenthesisInner(tower) : tower) as T | undefined;
}

// Resolve before dealing any damage: breaking a shell must not add a second hit
// on its former occupant to the same area attack.
export function towerAreaTargets<T extends TowerState>(towers: readonly T[]) {
  return towers.filter(tower => tower.inPlay && tower.type !== "^" && !parenthesisInner(tower));
}

export function amplifierIsOrphaned(tower: TowerState) {
  return tower.type === "^" && tower.amplifierActivated === true &&
    !(tower.cellMembers ?? []).some(member => member !== tower && (member.inPlay || member.nullified) && sameCell(tower, member));
}

export function amplifierAtPoint(tower: Tower | undefined, x: number, y: number): Tower | undefined {
  const amplifier = towerCellMembers(tower).find(member => member.type === "^");
  return amplifier && x >= amplifier.x - 12 && x <= amplifier.x + 36 && y >= amplifier.y - 35 && y <= amplifier.y - 4 ? amplifier : undefined;
}

export function parenthesisAtPoint(tower: Tower | undefined, x: number, y: number) {
  if (!tower) return undefined;
  const guard = isParenthesisTower(tower) ? tower : tower.parenthesisGuard;
  if (!guard?.inPlay) return undefined;
  const dx = Math.abs(x - guard.x), dy = Math.abs(y - guard.y);
  return dx >= 25 && dx <= 36 && dy <= 27 ? guard : undefined;
}
