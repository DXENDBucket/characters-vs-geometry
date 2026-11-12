import type { BossKind, CardId, EnemyFamily } from "../types";

export const encyclopediaMechanicIds = [
  "haste", "power", "armorBoost", "magicResistanceBoost", "slowField", "healthLink", "transport", "pipeline",
  "topology", "continuousFire", "flying", "highFlying", "stasis", "freeze", "reversal", "sunder", "burning",
  "zeal", "unyielding", "trueDamage", "mirror", "sp", "invincible"
] as const;
export type EncyclopediaMechanicId = typeof encyclopediaMechanicIds[number];
type MechanicLinks = readonly EncyclopediaMechanicId[];

// Empty lists are intentional: editing a translation must never add or remove links.
export const towerMechanicLinks: Partial<Record<CardId, MechanicLinks>> = {
  A: [], a: [], B: [], b: [], C: [], c: ["sp"], D: [], d: ["sunder"], E: [], e: ["zeal"],
  F: [], f: ["stasis"], G: [], g: ["unyielding"], H: [], h: ["sp"], I: [], i: ["freeze"],
  J: [], j: ["sp", "trueDamage"], K: [], k: [], L: ["trueDamage"], l: [], M: [], m: ["mirror"],
  N: ["trueDamage"], n: ["trueDamage"], O: [], o: ["sp"], P: [], p: [], Q: ["stasis"], q: ["transport", "trueDamage"],
  R: [], r: ["reversal"], S: ["sp"], s: [], T: ["slowField", "trueDamage"], t: ["trueDamage"],
  U: [], u: ["healthLink"], V: [], v: ["stasis"], W: [], w: ["flying", "sp"], X: [], x: ["flying"],
  Y: [], y: ["burning", "sp"], Z: [], z: ["sp"],
  "^": [], "~": [], "?": [], "()": ["transport"], "[]": ["transport"], "!": ["continuousFire", "sp"],
  "+": ["pipeline"], "-": ["pipeline"], "*": ["pipeline"], "/": ["pipeline"], "&": ["topology"],
  "=": ["pipeline"], "1": ["pipeline"], "0": ["pipeline"], "@": ["sp"], "#": ["sp"]
};

export const enemyMechanicLinks: Record<EnemyFamily, MechanicLinks> = {
  chevronLeader: [], dollar: ["power", "haste", "sp"], plus: ["sp"], minus: ["flying"],
  equals: ["healthLink"], parentheses: ["transport", "flying"], tilde: [], circle: [], triangle: [], triangleRam: [],
  angelPentagonRam: ["flying"], mortarTriangle: [], pentagon: [], angelPentagon: ["flying", "sp"],
  archangelHeptagon: ["flying", "highFlying", "sp"], shootingPentagon: [], diamond: [], hexagon: ["armorBoost", "sp"],
  chargingHexagon: ["haste"], hexMace: [], hexSpellBulwark: ["magicResistanceBoost"], heart: ["haste", "trueDamage", "sp"],
  burrowArrow: ["transport"], slopeTriangle: ["highFlying"], invertedTriangle: [], shootingTriangle: [],
  dodecahedronCompanion: ["flying", "invincible"], trapezoid: [], solarBomb: ["trueDamage", "invincible"], square: []
};

export const bossMechanicLinks: Record<BossKind, MechanicLinks> = {
  cube: ["sp"], cube2: ["sp"],
  tetrahedron: ["haste", "power", "invincible", "sp"], tetrahedron2: ["haste", "power", "invincible", "sp"],
  dodecahedron: ["flying", "invincible", "sp"], dodecahedron2: ["flying", "invincible", "sp"],
  smallStellatedDodecahedron: [], octahedron: ["healthLink", "trueDamage", "invincible"],
  octahedron2: ["healthLink", "trueDamage", "invincible"],
  icosahedron: ["haste", "power", "flying", "healthLink", "invincible", "sp"], del: ["invincible", "sp"]
};

export const wordMechanicLinks: Record<string, MechanicLinks> = {
  AXE: [], CARE: [], CAST: ["sp"], CHAIN: ["burning", "stasis"], Charset: [], FIRE: ["burning"], ICE: ["stasis"],
  LINK: ["healthLink"], RISK: [], WALL: [], Words: ["healthLink"]
};
