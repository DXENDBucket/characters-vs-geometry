import { wordDefinitions, type WordDefinition } from "../data/words";
import { LANES, COLUMNS } from "../config";
import type { TowerState as Tower } from "./towerState";
import { towerCell, validTowerCell, type TowerCell } from "./towerTopology";
import { scaleTowerHealthCapacity } from "./towerHealthRules";
import { getCardDefinition } from "../registry/cardDefinitions";
import { towerFormType } from "./towerIdentity";

export interface TowerWordMatch {
  definition: WordDefinition;
  towers: Tower[];
  origin: TowerCell;
  direction: TowerCell;
  active: boolean;
}

export function towerWordAffectsCell(match: TowerWordMatch, cell: TowerCell) {
  if (match.definition.scope === "global") return true;
  return (cell.lane - match.origin.lane) * match.direction.column ===
    (cell.column - match.origin.column) * match.direction.lane;
}

export function towerWordCells(match: TowerWordMatch) {
  const cells: TowerCell[] = [];
  for (let lane = 0; lane < LANES; lane++) for (let column = 0; column < COLUMNS; column++) {
    if (towerWordAffectsCell(match, { lane, column })) cells.push({ lane, column });
  }
  return cells;
}

const directions = [
  { lane: 0, column: 1 }, { lane: 1, column: 0 }, { lane: 1, column: 1 }, { lane: 1, column: -1 },
  { lane: 0, column: -1 }, { lane: -1, column: 0 }, { lane: -1, column: -1 }, { lane: -1, column: 1 }
];
const eligible = (tower: Tower) => tower.inPlay && !tower.nullified && !tower.transient && validTowerCell(tower);
const key = (cell: TowerCell) => `${cell.lane}:${cell.column}`;

export function findTowerWords(towers: readonly Tower[], definitions = wordDefinitions): TowerWordMatch[] {
  const letters = towers.filter(tower => eligible(tower) && /^[A-Za-z]$/.test(tower.type))
    .sort((a, b) => towerCell(a).lane - towerCell(b).lane || towerCell(a).column - towerCell(b).column || a.placedOrder - b.placedOrder);
  const cells = new Map(letters.map(tower => [key(towerCell(tower)), tower]));
  const matches: TowerWordMatch[] = [];
  for (const definition of definitions) {
    const normalize = (value: string) => definition.caseSensitive ? value : value.toUpperCase();
    const word = normalize(definition.word);
    const seen = new Set<string>();
    let activeCount = 0;
    for (const start of letters) {
      if (normalize(start.type) !== word[0]) continue;
      const origin = towerCell(start);
      for (const direction of directions) {
        const members: Tower[] = [];
        for (let i = 0; i < word.length; i++) {
          const tower = cells.get(key({ lane: origin.lane + direction.lane * i, column: origin.column + direction.column * i }));
          if (!tower || normalize(tower.type) !== word[i]) break;
          members.push(tower);
        }
        if (members.length !== word.length) continue;
        const identity = members.map(tower => tower.id).sort().join("|");
        if (seen.has(identity)) continue;
        seen.add(identity);
        matches.push({ definition, towers: members, origin: { lane: origin.lane, column: origin.column }, direction,
          active: activeCount++ < (definition.maxActive ?? Infinity) });
      }
    }
  }
  return matches;
}

interface WordCache { signature: string; towers: Tower[]; matches: TowerWordMatch[] }
const caches = new WeakMap<readonly Tower[], WordCache>();
const activationOrders = new WeakMap<readonly Tower[], readonly string[]>();
const activationKey = (match: TowerWordMatch) => `${match.definition.word}:${match.towers.map(tower => tower.entityId ?? tower.id).join(",")}`;

function selectActiveWords(matches: TowerWordMatch[], order: readonly string[]) {
  const counts = new Map<string, number>();
  const limited = matches.filter(match => match.definition.maxActive !== undefined);
  limited.sort((a, b) => {
    const first = order.indexOf(activationKey(a)), second = order.indexOf(activationKey(b));
    return (first < 0 ? order.length : first) - (second < 0 ? order.length : second);
  });
  for (const match of limited) {
    const count = counts.get(match.definition.word) ?? 0;
    match.active = count < match.definition.maxActive!;
    counts.set(match.definition.word, count + 1);
  }
}

// Restore binds saved priority without advancing or rewriting authoritative queue state.
export function bindWordActivationOrder(towers: readonly Tower[], order: readonly string[]) {
  activationOrders.set(towers, order);
  selectActiveWords(towerWordMatches(towers), order);
}

// Shared derived cache: no graphics or word matches enter battle snapshots.
export function towerWordMatches(towers: readonly Tower[]) {
  const signature = towers.map(tower => `${tower.type}:${key(towerCell(tower))}:${eligible(tower)}`).join("|");
  const cached = caches.get(towers);
  if (cached?.signature === signature && cached.towers.every((tower, i) => tower === towers[i])) return cached.matches;
  const matches = findTowerWords(towers);
  const order = activationOrders.get(towers);
  if (order) selectActiveWords(matches, order);
  caches.set(towers, { signature, towers: [...towers], matches });
  return matches;
}

export function syncTowerWords(towers: Tower[], order?: string[]) {
  const matches = towerWordMatches(towers);
  if (order) {
    const keys = matches.filter(match => match.definition.maxActive !== undefined).map(activationKey);
    const current = new Set(keys), retained = order.filter(key => current.has(key));
    const seen = new Set(retained);
    for (const key of keys) if (!seen.has(key)) { retained.push(key); seen.add(key); }
    order.splice(0, order.length, ...retained);
    bindWordActivationOrder(towers, order);
  }
  // Count complete formations, including standby globals; shared letters count per formation.
  const totalLength = matches.reduce((sum, match) => sum + match.towers.length, 0);
  for (const tower of towers) {
    let bonus = 0;
    let healthBonus = 0;
    let spRecovery = 0, overhealTransfer = false;
    let physicalReduction: Tower["wordPhysicalReduction"];
    let armor = 0, resistance = 0, healing = 0, stasis = 0, chain = 0;
    let burning: Tower["wordBurning"];
    if (eligible(tower)) {
      const cell = towerCell(tower), applied = new Set<string>();
      const category = getCardDefinition(towerFormType(tower)).category;
      for (const match of matches) {
        if (!match.active || applied.has(match.definition.word)) continue;
        if (!towerWordAffectsCell(match, cell)) continue;
        if (match.definition.targetCategory && match.definition.targetCategory !== category) continue;
        bonus += match.definition.attackBonus ?? 0;
        healthBonus += match.definition.maxHpBonus ?? 0;
        spRecovery += match.definition.spRecoveryBonus ?? 0;
        overhealTransfer ||= match.definition.overhealTransfer ?? false;
        if (match.definition.physicalReduction) physicalReduction = match.definition.physicalReduction;
        const lengthBonus = match.definition.formationLengthBonus;
        if (lengthBonus) {
          const amount = Math.min(lengthBonus.cap, totalLength * lengthBonus.perLetter);
          bonus += amount;
          healthBonus += amount;
        }
        armor += match.definition.armorBonus ?? 0;
        resistance += match.definition.magicResistanceBonus ?? 0;
        healing += match.definition.healingReceivedBonus ?? 0;
        stasis = Math.max(stasis, match.definition.stasisOnHit ?? 0);
        chain = Math.max(chain, match.definition.chainOnHit ?? 0);
        const effect = match.definition.burningOnHit;
        if (effect && (!burning || effect.ratio > burning.ratio)) burning = effect;
        applied.add(match.definition.word);
      }
    }
    if (bonus) tower.wordAttackBonus = bonus;
    else delete tower.wordAttackBonus;
    const previousHealthBonus = tower.wordMaxHpBonus ?? 0;
    if (healthBonus !== previousHealthBonus) {
      scaleTowerHealthCapacity(tower, (1 + healthBonus) / (1 + previousHealthBonus));
      if (healthBonus) tower.wordMaxHpBonus = healthBonus; else delete tower.wordMaxHpBonus;
    }
    if (armor) tower.wordArmorBonus = armor; else delete tower.wordArmorBonus;
    if (spRecovery) tower.wordSpRecoveryBonus = spRecovery; else delete tower.wordSpRecoveryBonus;
    if (overhealTransfer) tower.wordOverhealTransfer = true; else delete tower.wordOverhealTransfer;
    if (physicalReduction) tower.wordPhysicalReduction = physicalReduction; else delete tower.wordPhysicalReduction;
    if (resistance) tower.wordMagicResistanceBonus = resistance; else delete tower.wordMagicResistanceBonus;
    if (healing) tower.wordHealingReceivedBonus = healing; else delete tower.wordHealingReceivedBonus;
    if (stasis) tower.wordStasisOnHit = stasis; else delete tower.wordStasisOnHit;
    if (chain) tower.wordChainOnHit = chain; else delete tower.wordChainOnHit;
    if (burning) tower.wordBurning = burning;
    else delete tower.wordBurning;
  }
}

export function wordCardCooldownMultiplier(towers: readonly Tower[]) {
  let bonus = 0;
  const applied = new Set<string>();
  for (const match of towerWordMatches(towers)) {
    if (!match.active || applied.has(match.definition.word)) continue;
    bonus += match.definition.cardCooldownBonus ?? 0;
    applied.add(match.definition.word);
  }
  return Math.max(0, 1 + bonus);
}
