import type { EditorEdge, EditorNode } from "@/store/useEditorStore";
import type { VariableDefinition } from "@/lib/schemas/vn";

export type ValidationIssue = {
  id: string;
  severity: "error" | "warning";
  nodeId: string | null;
  message: string;
};

export function validateStoryGraph(
  startNodeId: string | null,
  nodes: EditorNode[],
  edges: EditorEdge[],
  variables: VariableDefinition[],
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (nodes.length === 0) {
    issues.push({
      id: "empty-project",
      severity: "warning",
      nodeId: null,
      message: "Project has no scene nodes yet.",
    });
    return issues;
  }

  const sorted = [...nodes].sort((a, b) => a.order - b.order);
  const nodeMap = new Map(sorted.map((n) => [n.id, n]));
  const varIds = new Set(variables.map((v) => v.id));

  const effectiveStart =
    startNodeId && nodeMap.has(startNodeId) ? startNodeId : sorted[0].id;

  if (!startNodeId || !nodeMap.has(startNodeId)) {
    issues.push({
      id: "missing-start",
      severity: "error",
      nodeId: effectiveStart,
      message: "Start node is not explicitly set (defaulting to first scene).",
    });
  }

  // BFS reachability matching VNPlayer traversal rules
  const visited = new Set<string>();
  const queue: string[] = [effectiveStart];

  while (queue.length > 0) {
    const currId = queue.shift()!;
    if (visited.has(currId)) continue;
    visited.add(currId);

    const node = nodeMap.get(currId);
    if (!node) continue;

    const outgoing = edges.filter((e) => e.sourceNodeId === currId);
    for (const e of outgoing) {
      if (nodeMap.has(e.targetNodeId) && !visited.has(e.targetNodeId)) {
        queue.push(e.targetNodeId);
      }
    }

    // Linear fallthrough when default handle has no explicit edge
    if (
      node.data.type !== "CHOICE" &&
      node.data.type !== "CONDITION" &&
      node.data.type !== "MINIGAME" &&
      node.data.type !== "IMAGEMAP"
    ) {
      const hasDefaultEdge = outgoing.some(
        (e) => (e.sourceHandle ?? "default") === "default",
      );
      if (!hasDefaultEdge) {
        const idx = sorted.findIndex((n) => n.id === currId);
        if (idx >= 0 && idx + 1 < sorted.length) {
          const nextId = sorted[idx + 1].id;
          if (!visited.has(nextId)) queue.push(nextId);
        }
      }
    }
  }

  for (const node of sorted) {
    if (!visited.has(node.id)) {
      issues.push({
        id: `unreachable-${node.id}`,
        severity: "warning",
        nodeId: node.id,
        message: `Unreachable ${node.type} node (no incoming path from Start).`,
      });
    }

    const outgoing = edges.filter((e) => e.sourceNodeId === node.id);

    if (node.data.type === "CHOICE") {
      for (const ch of node.data.choices) {
        const wired = outgoing.some(
          (e) => e.sourceHandle === ch.id && nodeMap.has(e.targetNodeId),
        );
        if (!wired) {
          issues.push({
            id: `unwired-choice-${node.id}-${ch.id}`,
            severity: "error",
            nodeId: node.id,
            message: `Choice option "${ch.text}" has no outgoing target node.`,
          });
        }
      }
    }

    if (node.data.type === "CONDITION") {
      for (const branch of ["true", "false"] as const) {
        const wired = outgoing.some(
          (e) => e.sourceHandle === branch && nodeMap.has(e.targetNodeId),
        );
        if (!wired) {
          issues.push({
            id: `unwired-cond-${node.id}-${branch}`,
            severity: "error",
            nodeId: node.id,
            message: `Condition "${branch.toUpperCase()}" branch is not connected.`,
          });
        }
      }
    }
    if (node.data.type === "IMAGEMAP") {
      if (node.data.hotspots.length === 0) {
        issues.push({
          id: `empty-imagemap-${node.id}`,
          severity: "error",
          nodeId: node.id,
          message: "Image Map node must have at least one hotspot.",
        });
      }
      for (const hs of node.data.hotspots) {
        const wired = outgoing.some(
          (e) => e.sourceHandle === hs.id && nodeMap.has(e.targetNodeId),
        );
        if (!wired) {
          issues.push({
            id: `unwired-hotspot-${node.id}-${hs.id}`,
            severity: "warning",
            nodeId: node.id,
            message: `Hotspot "${hs.label}" is not connected to a target node.`,
          });
        }
      }
    }

    if (node.data.type === "MINIGAME") {
      for (const outcome of ["win", "lose"] as const) {
        const wired = outgoing.some(
          (e) => e.sourceHandle === outcome && nodeMap.has(e.targetNodeId),
        );
        if (!wired) {
          issues.push({
            id: `unwired-minigame-${node.id}-${outcome}`,
            severity: "error",
            nodeId: node.id,
            message: `Minigame "${outcome.toUpperCase()}" branch is not connected.`,
          });
        }
      }
    }

    if (
      (node.data.type === "VARIABLE_SET" || node.data.type === "CONDITION") &&
      !varIds.has(node.data.variableId)
    ) {
      issues.push({
        id: `missing-var-${node.id}`,
        severity: "error",
        nodeId: node.id,
        message: `${node.type} references an undefined variable.`,
      });
    }
  }

  return issues;
}
