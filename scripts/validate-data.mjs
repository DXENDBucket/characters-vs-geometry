import fs from "node:fs";
import ts from "typescript";
import { createTypeScriptLoader } from "./helpers/load-typescript.mjs";

const files = {
  types: read("src/types.ts"),
  cards: read("src/data/cards.ts"),
  cardBehaviors: read("src/game/cardBehaviorRules.ts"),
  cardUnlocks: read("src/data/cardUnlocks.ts"),
  levels: read("src/data/levels.ts"),
  waveReference: read("wave-reference.md")
};

const errors = [];

const cardIds = parseUnionLiterals(files.types, "CardId");
const enemyFamilies = parseUnionLiterals(files.types, "EnemyFamily");
const load = createTypeScriptLoader();
const { hasTranslation } = load("src/i18n.ts");
const enemyRegistry = load("src/registry/enemies.ts");
const { enemyArchetypes } = load("src/data/enemyArchetypes.ts");
const { ENEMY_SKILLS, ENEMY_AURAS } = load("src/data/enemyAbilities.ts");
const { TOWER_SKILLS } = load("src/data/towerAbilities.ts");
const { BOSS_SKILLS, ICOSAHEDRON_PHASE_SKILL_SP } = load("src/data/bossAbilities.ts");
const bossSkillNames = parseUnionLiterals(files.types, "BossSkillName");
expectSameSet("BossSkillName union", bossSkillNames, "BOSS_SKILLS", Object.keys(BOSS_SKILLS));
for (const [id, skill] of Object.entries(BOSS_SKILLS)) {
  for (const field of ["initialSp", "maxSp", "cost", "regen", "duration"]) {
    if (!Number.isFinite(skill[field]) || skill[field] < 0) errors.push(`Boss skill "${id}" has invalid ${field}.`);
  }
  if (skill.maxSp <= 0 || skill.cost <= 0 || skill.cost > skill.maxSp || skill.initialSp > skill.maxSp) {
    errors.push(`Boss skill "${id}" has inconsistent SP limits.`);
  }
  if (!hasTranslation(skill.nameKey)) errors.push(`Boss skill "${id}" is missing a localized name.`);
  if (skill.recoveryHp && (!Number.isFinite(skill.recoveryHp.ratio) || skill.recoveryHp.ratio < 0 || skill.recoveryHp.ratio > 1)) {
    errors.push(`Boss skill "${id}" has an invalid recovery HP threshold.`);
  }
  if (skill.criticalRegenMultiplier !== undefined && (!Number.isFinite(skill.criticalRegenMultiplier) || skill.criticalRegenMultiplier < 0)) {
    errors.push(`Boss skill "${id}" has invalid critical recovery.`);
  }
  if (skill.grantsSp && (!bossSkillNames.includes(skill.grantsSp.skill) || !Number.isFinite(skill.grantsSp.amount) || skill.grantsSp.amount < 0)) {
    errors.push(`Boss skill "${id}" has an invalid SP grant.`);
  }
}
for (const [phase, skills] of Object.entries(ICOSAHEDRON_PHASE_SKILL_SP)) {
  if (!Number.isInteger(Number(phase)) || Number(phase) < 0) errors.push(`Invalid Boss skill phase "${phase}".`);
  for (const [name, sp] of Object.entries(skills)) {
    if (!BOSS_SKILLS[name] || !Number.isFinite(sp) || sp < 0 || sp > BOSS_SKILLS[name].maxSp) {
      errors.push(`Invalid phase ${phase} initial SP for "${name}".`);
    }
  }
}
const towerSkillKeys = new Set();
for (const [id, skill] of Object.entries(TOWER_SKILLS)) {
  if (!cardIds.includes(id)) errors.push(`Skill "${id}" has an unknown tower.`);
  if (!skill.stateKey || towerSkillKeys.has(skill.stateKey)) errors.push(`Skill "${id}" has a missing or duplicate state key.`);
  towerSkillKeys.add(skill.stateKey);
  for (const field of ["initialSp", "maxSp", "cost", "regen", "duration", "regenPerLevel"]) {
    const value = skill[field] ?? 0;
    if (!Number.isFinite(value) || value < 0) errors.push(`Tower skill "${id}" has invalid ${field}.`);
  }
  if (skill.maxSp <= 0 || skill.cost <= 0 || skill.cost > skill.maxSp || skill.initialSp > skill.maxSp) {
    errors.push(`Tower skill "${id}" has inconsistent SP limits.`);
  }
  if (!hasTranslation(skill.nameKey)) errors.push(`Tower skill "${id}" is missing a localized name.`);
  if (skill.activation === "automatic" && (skill.requiresTarget || skill.supportsGroup)) {
    errors.push(`Tower skill "${id}" combines automatic activation with manual controls.`);
  }
}
for (const [id, skill] of Object.entries(ENEMY_SKILLS)) {
  if (!enemyFamilies.includes(skill.family)) errors.push(`Skill "${id}" has an unknown enemy family.`);
  for (const field of ["initialSp", "maxSp", "cost", "regen", "duration", "initialSpPerRank", "regenPerRank"]) {
    const value = skill[field] ?? 0;
    if (!Number.isFinite(value) || value < 0) errors.push(`Skill "${id}" has invalid ${field}.`);
  }
  if (skill.maxSp <= 0 || skill.cost <= 0 || skill.cost > skill.maxSp || skill.initialSp > skill.maxSp) {
    errors.push(`Skill "${id}" has inconsistent SP limits.`);
  }
  if (!hasTranslation(skill.nameKey)) errors.push(`Skill "${id}" is missing a localized name.`);
}
for (const [id, aura] of Object.entries(ENEMY_AURAS)) {
  if (!aura.families.length || aura.families.some(family => !enemyFamilies.includes(family))) {
    errors.push(`Aura "${id}" has an invalid source family.`);
  }
}
const bossKinds = parseUnionLiterals(files.types, "BossKind");
const cardDefinitions = parseCardDefinitions(files.cards);
const enemyDefinitions = Object.keys(enemyRegistry.allEnemyDefinitions);
const enemyRegistrations = Object.keys(enemyRegistry.allEnemyRegistrations);
const cardBehaviorIds = parseObjectKeys(files.cardBehaviors, "cardBehaviorsById");
const cardUnlockRequirements = parseCardUnlockRequirements(files.cardUnlocks);
const initialCardIds = parseStringArray(files.cardUnlocks, "INITIAL_CARD_IDS");
const { levelConfigs, levelNodes, levelPreviewEnemyKinds } = load("src/data/levels.ts");
const { LANES } = load("src/config.ts");
const levelConfigIds = Object.keys(levelConfigs);
const levelNodeIds = levelNodes.map(node => node.id);
const levelEnemyKinds = unique(Object.values(levelConfigs).flatMap(level => [
  ...levelPreviewEnemyKinds(level), ...(level.bossPhases ?? []).flatMap(phase => phase.enemyKinds)
]));
for (const level of Object.values(levelConfigs)) {
  for (const field of ["spawnLanes", "deployableLanes", "bossLanes"]) {
    const lanes = level[field];
    if (lanes && (!lanes.length || new Set(lanes).size !== lanes.length ||
        lanes.some(lane => !Number.isInteger(lane) || lane < 0 || lane >= LANES))) {
      errors.push(`Level "${level.id}" has invalid ${field}.`);
    }
  }
  if (level.bossLanes && (level.bossKind !== "del" || level.bossEndless || level.bossPhases)) {
    errors.push(`Level "${level.id}" has unsupported independent Boss configuration.`);
  }
  if (level.flagWeightMultiplier !== undefined && (!Number.isFinite(level.flagWeightMultiplier) || level.flagWeightMultiplier < 0)) {
    errors.push(`Level "${level.id}" has invalid flag weight multiplier.`);
  }
  const nul = level.periodicTowerNullification;
  const sweep = level.periodicDelSweep;
  if (sweep && (level.bossKind || !Number.isFinite(sweep.intervalMs) || !Number.isFinite(sweep.warningMs) ||
      sweep.warningMs <= 0 || sweep.intervalMs <= sweep.warningMs || !Number.isFinite(sweep.speed) || sweep.speed <= 0 ||
      !Number.isFinite(sweep.sealMs) || sweep.sealMs <= 0 || !sweep.laneGroups.length ||
      sweep.laneGroups.some(lanes => !lanes.length || new Set(lanes).size !== lanes.length ||
        lanes.some(lane => !Number.isInteger(lane) || lane < 0 || lane >= LANES)))) {
    errors.push(`Level "${level.id}" has invalid periodic DEL sweep settings.`);
  }
  if (nul && (!Number.isFinite(nul.intervalMs) || !Number.isFinite(nul.durationMs) ||
      nul.durationMs <= 0 || nul.intervalMs <= nul.durationMs ||
      nul.initialDelayMs !== undefined && (!Number.isFinite(nul.initialDelayMs) || nul.initialDelayMs <= 0))) {
    errors.push(`Level "${level.id}" has an invalid periodic NUL duration or interval.`);
  }
  for (const spawn of level.extraWaveSpawns ?? []) {
    if (spawn.lane !== undefined && spawn.lane !== "all" && (!Number.isInteger(spawn.lane) || spawn.lane < 0 || spawn.lane >= LANES)) {
      errors.push(`Level "${level.id}" has an invalid extra wave spawn lane.`);
    }
    if (spawn.wave !== undefined && (!Number.isSafeInteger(spawn.wave) || spawn.wave < 1 ||
        level.totalWaves !== undefined && spawn.wave > level.totalWaves)) {
      errors.push(`Level "${level.id}" has an invalid extra spawn wave.`);
    }
  }
  for (const spawn of level.periodicEnemySpawns ?? []) {
    if (!Number.isInteger(spawn.lane) || spawn.lane < 0 || spawn.lane >= LANES ||
        !Number.isFinite(spawn.intervalMs) || spawn.intervalMs <= 0) {
      errors.push(`Level "${level.id}" has an invalid periodic enemy spawn.`);
    }
  }
}
const levelBossKinds = unique(Object.values(levelConfigs).map(level => level.bossKind).filter(Boolean));
const cardRows = parseWaveReferenceCards(files.waveReference);

expectSameSet("CardId union", cardIds, "cardDefinitions", cardDefinitions.map((card) => card.id));
expectSameSet("CardId union", cardIds, "cardBehaviorsById", cardBehaviorIds);
expectSameSet("CardId union", cardIds, "cardUnlockRequirements", cardUnlockRequirements.map((entry) => entry.id));
expectSameSet(
  "INITIAL_CARD_IDS",
  initialCardIds,
  "cards with no unlock requirement",
  cardUnlockRequirements.filter((entry) => entry.levelId === null).map((entry) => entry.id)
);
expectSameSet("EnemyFamily union", enemyFamilies, "enemyArchetypes", Object.keys(enemyArchetypes));
expectSameSet("enemyDefinitions", enemyDefinitions, "enemyRegistrations", enemyRegistrations);
expectSameSet("levelNodes", levelNodeIds, "levelConfigs", levelConfigIds);

for (const kind of levelEnemyKinds) {
  if (!enemyRegistry.isEnemyKind(kind)) {
    errors.push(`Level config references unknown enemy kind "${kind}".`);
  } else {
    const definition = enemyRegistry.getEnemyDefinition(kind);
    for (const field of ["hp", "armor", "magicResistance", "damage", "weight"]) {
      if (!Number.isFinite(definition[field]) || definition[field] < 0) errors.push(`Invalid ${kind}.${field}.`);
    }
  }
}

for (const kind of levelBossKinds) {
  if (!bossKinds.includes(kind)) {
    errors.push(`Level config references unknown boss kind "${kind}".`);
  }
}

for (const requirement of cardUnlockRequirements) {
  if (requirement.levelId !== null && !levelNodeIds.includes(requirement.levelId)) {
    errors.push(`Card "${requirement.id}" has unknown unlock level "${requirement.levelId}".`);
  }
}

for (const card of cardDefinitions) {
  const row = cardRows.get(card.id);
  if (!row) {
    errors.push(`wave-reference.md is missing character row for "${card.id}".`);
    continue;
  }

  compareField(card.id, "cost", card.cost, row.cost);
  compareField(card.id, "HP", card.maxHp, row.hp);
  compareField(card.id, "armor", card.armor, row.armor);
  compareField(card.id, "MR", card.magicResistance, row.mr);
}

for (const id of cardRows.keys()) {
  if (!cardDefinitions.some((card) => card.id === id)) {
    errors.push(`wave-reference.md has character row for unknown card "${id}".`);
  }
}

if (errors.length > 0) {
  console.error("Validation failed:");
  for (const error of errors) {
    console.error(`- ${error}`);
  }
  process.exit(1);
}

console.log("Validation passed.");

function read(path) {
  return fs.readFileSync(path, "utf8");
}

function parseUnionLiterals(source, typeName) {
  const match = source.match(new RegExp(`export type ${typeName} =([\\s\\S]*?);`));
  if (!match) {
    errors.push(`Could not find type union "${typeName}".`);
    return [];
  }
  return [...match[1].matchAll(/"([^"]+)"/g)].map((literal) => literal[1]);
}

function parseCardDefinitions(source) {
  return [...source.matchAll(/^\s*\{\s*\n\s*id: "([^"]+)",[\s\S]*?^\s*\}/gm)].map((match) => {
    const block = match[0];
    return {
      id: match[1],
      cost: numberField(block, "cost"),
      maxHp: numberField(block, "maxHp"),
      armor: numberField(block, "armor") ?? 0,
      magicResistance: numberField(block, "magicResistance") ?? 0
    };
  });
}

function parseCardUnlockRequirements(source) {
  const body = parseObjectBody(source, "cardUnlockRequirements");
  if (!body) {
    errors.push("Could not find cardUnlockRequirements.");
    return [];
  }

  return objectProperties(source, "cardUnlockRequirements").map(property => ({
    id: property.name.text,
    levelId: ts.isStringLiteral(property.initializer) ? property.initializer.text : null
  }));
}

function parseStringArray(source, name) {
  const match = source.match(new RegExp(`${name}\\s*=\\s*\\[([^\\]]*)\\]`));
  if (!match) {
    errors.push(`Could not find array "${name}".`);
    return [];
  }
  return [...match[1].matchAll(/"([^"]+)"/g)].map((item) => item[1]);
}

function parseObjectKeys(source, objectName) {
  const objectBody = parseObjectBody(source, objectName);
  if (!objectBody) {
    errors.push(`Could not find object "${objectName}".`);
    return [];
  }
  return objectProperties(source, objectName).map(property => property.name.text);
}

function objectProperties(source, name) {
  const file = ts.createSourceFile("data.ts", source, ts.ScriptTarget.Latest, true);
  let properties = [];
  function visit(node) {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === name &&
        node.initializer && ts.isObjectLiteralExpression(node.initializer)) {
      properties = node.initializer.properties.filter(ts.isPropertyAssignment);
    }
    ts.forEachChild(node, visit);
  }
  visit(file);
  return properties;
}

function parseObjectBody(source, objectName) {
  const start = source.indexOf(objectName);
  if (start < 0) {
    return "";
  }
  const braceStart = source.indexOf("{", start);
  if (braceStart < 0) {
    return "";
  }

  let depth = 0;
  for (let index = braceStart; index < source.length; index += 1) {
    const char = source[index];
    if (char === "{") {
      depth += 1;
    } else if (char === "}") {
      depth -= 1;
      if (depth === 0) {
        return source.slice(braceStart + 1, index);
      }
    }
  }
  return "";
}

function parseWaveReferenceCards(source) {
  return new Map(
    [...source.matchAll(/^\| ([^|\s]+) \| [^|]+ \| [^|]+ \| (\d+) \| [^|]+ \| (\d+) \| (\d+) \| (\d+) \|/gm)].map(
      (match) => [
        match[1],
        {
          cost: Number(match[2]),
          hp: Number(match[3]),
          armor: Number(match[4]),
          mr: Number(match[5])
        }
      ]
    )
  );
}

function numberField(source, fieldName) {
  const match = source.match(new RegExp(`${fieldName}:\\s*([0-9_]+)`));
  return match ? Number(match[1].replaceAll("_", "")) : undefined;
}

function compareField(id, label, codeValue, docValue) {
  if (codeValue !== docValue) {
    errors.push(`Card "${id}" ${label} mismatch: code=${codeValue}, wave-reference=${docValue}.`);
  }
}

function expectSameSet(leftName, leftItems, rightName, rightItems) {
  const left = unique(leftItems);
  const right = unique(rightItems);
  for (const item of left) {
    if (!right.includes(item)) {
      errors.push(`${rightName} is missing "${item}" from ${leftName}.`);
    }
  }
  for (const item of right) {
    if (!left.includes(item)) {
      errors.push(`${rightName} has extra "${item}" not present in ${leftName}.`);
    }
  }
}

function unique(items) {
  return [...new Set(items)];
}
