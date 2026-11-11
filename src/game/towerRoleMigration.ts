import type { CardId } from "../types";
import { validateSaveGraph, type SaveGraph, type Value } from "./saveGraph";

export function swappedTowerRole(id: CardId): CardId {
  return id === "y" ? "~" : id === "~" ? "y" : id === "?~" ? "?y" : id;
}

function nodeData(graph: SaveGraph, value: Value | undefined) {
  return value && typeof value === "object" && "ref" in value ? graph.nodes[value.ref]?.data : undefined;
}

export function needsTowerRoleMigration(graph: SaveGraph) {
  const root = nodeData(graph, graph.root), simulation = nodeData(graph, root?.simulation);
  return root?.cardRoleVersion !== 21 && (simulation?.version === undefined ||
    typeof simulation.version === "number" && simulation.version < 21);
}

// Rewrite only card identities. In particular, coordinate keys and movementAxis="y" stay intact.
export function migrateTowerRoles(graph: SaveGraph): SaveGraph {
  if (!needsTowerRoleMigration(graph)) return graph;
  validateSaveGraph(graph);
  const migrated: SaveGraph = { root: graph.root, nodes: graph.nodes.map(node => ({ kind: node.kind, data: { ...node.data } })) };
  let changed = false;
  const swap = (value: Value) => {
    const next = typeof value === "string" ? swappedTowerRole(value as CardId) : value;
    changed ||= next !== value;
    return next;
  };
  const keyed = new Set<number>();
  const cardArrays = new Set<number>();
  for (const node of migrated.nodes) {
    for (const key of ["selectedCards", "allowedCards", "cards", "imitatedSkills"]) {
      const value = node.data[key];
      if (value && typeof value === "object" && "ref" in value && migrated.nodes[value.ref].kind === "array") cardArrays.add(value.ref);
    }
  }
  const cardPairs = new Set<number>();
  for (const index of cardArrays) for (const value of Object.values(migrated.nodes[index].data)) {
    if (value && typeof value === "object" && "ref" in value && migrated.nodes[value.ref].kind === "array") cardPairs.add(value.ref);
  }
  for (const [index, node] of migrated.nodes.entries()) {
    for (const key of ["routedSkills", "pipelineSkillContexts", "imitatedSkillLevels"]) {
      const value = node.data[key];
      if (value && typeof value === "object" && "ref" in value) keyed.add(value.ref);
    }
    if (node.kind === "array") {
      if (cardArrays.has(index)) for (const key of Object.keys(node.data)) node.data[key] = swap(node.data[key]);
      else if (cardPairs.has(index) && "0" in node.data) node.data[0] = swap(node.data[0]);
    } else {
      for (const key of ["type", "card", "copiedType", "sourceCardId", "sourceBehaviorType", "selectedCardId"]) {
        if (key in node.data) node.data[key] = swap(node.data[key]);
      }
      if ("readyAt" in node.data && "id" in node.data) node.data.id = swap(node.data.id);
    }
  }
  for (const index of keyed) migrated.nodes[index].data = Object.fromEntries(
    Object.entries(migrated.nodes[index].data).map(([key, value]) => [swap(key) as string, value]));
  if (!changed) return graph;
  // Preserve the original simulation version for other independent migrations.
  const root = nodeData(migrated, migrated.root);
  if (root) root.cardRoleVersion = 21;
  return migrated;
}
