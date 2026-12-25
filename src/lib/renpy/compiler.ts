import type { EditorAsset, EditorEdge, EditorNode } from "@/store/useEditorStore";
import type { AssetType, StageSprite, VariableDefinition } from "@/lib/schemas/vn";
import { parseRenpyScript, type RpyConditionExpr, type RpyStmt } from "./parser";

export type MissingAssetSpec = {
  placeholderId: string;
  name: string;
  type: AssetType;
};

export type CompiledRenpyProject = {
  startNodeId: string | null;
  variables: VariableDefinition[];
  nodes: EditorNode[];
  edges: EditorEdge[];
  missingAssets: MissingAssetSpec[];
  warnings: string[];
  detectedLabels: string[];
};

function normalizeKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/^.*[\\/]/, "")
    .replace(/\.[a-z0-9]+$/i, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function cleanDisplayLabel(raw: string): string {
  return raw
    .replace(/^.*[\\/]/, "")
    .replace(/\.[a-z0-9]+$/i, "")
    .trim();
}

export function compileRenpyToProject(
  source: string,
  existingAssets: EditorAsset[],
  existingVariables: VariableDefinition[]
): CompiledRenpyProject {
  const { statements, warnings } = parseRenpyScript(source);
  const compositeMap = new Map<string, { layers: string[]; line: number }>();
  const charMap = new Map<string, { displayName: string; color: string | null }>();
  const varMap = new Map<string, VariableDefinition>(
    existingVariables.map((v) => [v.name, v])
  );
  const missingMap = new Map<string, MissingAssetSpec>();

  function resolveOrQueueAsset(
    rawName: string | null,
    allowedTypes: AssetType[],
    line: number
  ): string | null {
    if (!rawName) return null;
    const target = normalizeKey(rawName);
    const found = existingAssets.find(
      (a) => allowedTypes.includes(a.type) && normalizeKey(a.name).includes(target)
    );
    if (found) return found.id;

    const primaryType = allowedTypes[0];
    const key = `${primaryType}:${target}`;
    let spec = missingMap.get(key);
    if (!spec) {
      spec = {
        placeholderId: `pending_${primaryType.toLowerCase()}_${target}`,
        name: cleanDisplayLabel(rawName) || target,
        type: primaryType,
      };
      missingMap.set(key, spec);
      warnings.push(
        `Line ${line}: Missing ${primaryType} "${spec.name}" — a dummy placeholder file will be auto-created on import.`
      );
    }
    return spec.placeholderId;
  }

  function ensureVariable(name: string, sampleValue: boolean | number | string): VariableDefinition {
    const existing = varMap.get(name);
    if (existing) return existing;
    const type =
      typeof sampleValue === "boolean"
        ? "BOOLEAN"
        : typeof sampleValue === "number"
        ? "NUMBER"
        : "STRING";
    const created: VariableDefinition = {
      id: `var_${crypto.randomUUID().slice(0, 8)}`,
      name,
      type,
      defaultValue: sampleValue,
    };
    varMap.set(name, created);
    return created;
  }
  const labelStmts: { name: string; body: RpyStmt[] }[] = [];
  const topLoose: RpyStmt[] = [];

  for (const stmt of statements) {
    if (stmt.kind === "define_char") {
      charMap.set(stmt.alias, { displayName: stmt.displayName, color: stmt.color });
    } else if (stmt.kind === "default_var") {
      ensureVariable(stmt.name, stmt.value);
    } else if (stmt.kind === "label") {
      labelStmts.push({ name: stmt.name, body: stmt.body });
    } else if (stmt.kind === "imagemap") {
      labelStmts.push({ name: stmt.name, body: [stmt] });
    } else {
      topLoose.push(stmt);
    }
  }

  if (topLoose.length > 0 && labelStmts.length === 0) {
    labelStmts.push({ name: "start", body: topLoose });
  }

  const startLabel = labelStmts.find((l) => l.name === "start");
  const firstJump = startLabel?.body.find((s) => s.kind === "jump" || s.kind === "call");
  const firstTargetName =
    firstJump && (firstJump.kind === "jump" || firstJump.kind === "call")
      ? firstJump.target
      : null;

  labelStmts.sort((a, b) => {
    const rank = (name: string) =>
      name === "start" ? 0 : name === firstTargetName ? 1 : 2;
    return rank(a.name) - rank(b.name);
  });

  const nodes: EditorNode[] = [];
  const edges: EditorEdge[] = [];
  const labelFirstNode = new Map<string, string>();
  const labelJumpAlias = new Map<string, string>();
  const pendingJumps: { fromNodeId: string; handle: string; targetLabel: string; line: number }[] = [];

  let activeBgId: string | null = null;
  let activeBgIsCg = false;
  let activeSprites: StageSprite[] = [];
  let pendingVoiceId: string | null = null;
  let pendingTransition: "NONE" | "FADE" | "DISSOLVE" | "SLIDE_LEFT" | "SLIDE_RIGHT" = "NONE";
  let pendingEffect: "NONE" | "SHAKE" | "FLASH" = "NONE";

  function pushNode(node: Omit<EditorNode, "order" | "posX" | "posY">, colOffset = 0): string {
    const order = nodes.length;
    const full: EditorNode = {
      ...node,
      order,
      posX: 120 + (order % 5) * 270,
      posY: 100 + Math.floor(order / 5) * 200 + colOffset * 140,
    };
    nodes.push(full);
    return full.id;
  }

  function compileConditionExpr(
    expr: RpyConditionExpr,
    incoming: { nodeId: string; handle: string }[],
    colOffset: number
  ): { trueTails: { nodeId: string; handle: string }[]; falseTails: { nodeId: string; handle: string }[] } {
    let currentIn = [...incoming];
    const trueTails: { nodeId: string; handle: string }[] = [];
    const falseTails: { nodeId: string; handle: string }[] = [];

    expr.clauses.forEach((clause, idx) => {
      const variable = ensureVariable(clause.variable, clause.value);
      const condId = `node_${crypto.randomUUID().slice(0, 8)}`;
      pushNode(
        {
          id: condId,
          type: "CONDITION",
          data: {
            type: "CONDITION",
            variableId: variable.id,
            operator: clause.operator,
            value: clause.value,
          },
        },
        colOffset
      );
      for (const t of currentIn) {
        edges.push({
          id: `edge_${crypto.randomUUID().slice(0, 8)}`,
          sourceNodeId: t.nodeId,
          targetNodeId: condId,
          sourceHandle: t.handle,
          label: null,
        });
      }

      const isLast = idx === expr.clauses.length - 1;
      if (expr.combinator === "AND") {
        falseTails.push({ nodeId: condId, handle: "false" });
        if (isLast) trueTails.push({ nodeId: condId, handle: "true" });
        else currentIn = [{ nodeId: condId, handle: "true" }];
      } else {
        trueTails.push({ nodeId: condId, handle: "true" });
        if (isLast) falseTails.push({ nodeId: condId, handle: "false" });
        else currentIn = [{ nodeId: condId, handle: "false" }];
      }
    });

    return { trueTails, falseTails };
  }
  function compileSeq(
    seq: RpyStmt[],
    incoming: { nodeId: string; handle: string }[],
    colOffset = 0
  ): { nodeId: string; handle: string }[] {
    let tails = [...incoming];

    function linkTails(targetId: string) {
      for (const t of tails) {
        edges.push({
          id: `edge_${crypto.randomUUID().slice(0, 8)}`,
          sourceNodeId: t.nodeId,
          targetNodeId: targetId,
          sourceHandle: t.handle,
          label: null,
        });
      }
      tails = [];
    }

    for (const stmt of seq) {
      if (stmt.kind === "define_char") {
        charMap.set(stmt.alias, { displayName: stmt.displayName, color: stmt.color });
      } else if (stmt.kind === "default_var") {
        ensureVariable(stmt.name, stmt.value);
      } else if (stmt.kind === "voice") {
        pendingVoiceId = resolveOrQueueAsset(stmt.assetName, ["SFX"], stmt.line);
      } else if (stmt.kind === "cutscene") {
        const videoAssetId = resolveOrQueueAsset(stmt.assetName, ["VIDEO"], stmt.line);
        const id = `node_${crypto.randomUUID().slice(0, 8)}`;
        pushNode(
          {
            id,
            type: "CUTSCENE",
            data: {
              type: "CUTSCENE",
              videoAssetId,
              allowSkip: true,
            },
          },
          colOffset
        );
        linkTails(id);
        tails = [{ nodeId: id, handle: "default" }];
      } else if (stmt.kind === "scene") {
        const prefersVideo = /\.(webm|mp4)$/i.test(stmt.assetName);
        activeBgId = resolveOrQueueAsset(
          stmt.assetName,
          prefersVideo ? ["VIDEO", "BACKGROUND"] : ["BACKGROUND", "VIDEO"],
          stmt.line
        );
        activeBgIsCg = stmt.isCg;
        activeSprites = [];
        if (stmt.transition !== "NONE") pendingTransition = stmt.transition;
        if (stmt.cameraEffect !== "NONE") pendingEffect = stmt.cameraEffect;
      } else if (stmt.kind === "with_fx") {
        if (stmt.transition !== "NONE") pendingTransition = stmt.transition;
        if (stmt.cameraEffect !== "NONE") pendingEffect = stmt.cameraEffect;
      } else if (stmt.kind === "ending") {
        const id = `node_${crypto.randomUUID().slice(0, 8)}`;
        pushNode(
          { id, type: "END", data: { type: "END", endingTitle: stmt.title, endingSubtitle: stmt.subtitle } },
          colOffset
        );
        linkTails(id);
        tails = [];
      } else if (stmt.kind === "show") {
        const baseTag = stmt.spriteName.split(" ")[0];
        const comp = compositeMap.get(stmt.spriteName) ?? compositeMap.get(baseTag);
        if (comp && comp.layers.length > 0) {
          const resolvedLayers = comp.layers
            .map((layerPath) => resolveOrQueueAsset(layerPath, ["SPRITE"], stmt.line))
            .filter((id): id is string => Boolean(id));
          if (resolvedLayers.length > 0) {
            activeSprites = activeSprites.filter((s) => s.name !== baseTag && s.position !== stmt.position);
            activeSprites.push({
              id: `spr_${crypto.randomUUID().slice(0, 6)}`,
              assetId: resolvedLayers[0],
              layerAssetIds: resolvedLayers.slice(1),
              name: baseTag,
              position: stmt.position,
              scale: 1,
            });
          }
        } else {
          const assetId = resolveOrQueueAsset(stmt.spriteName, ["SPRITE"], stmt.line);
          if (assetId) {
            activeSprites = activeSprites.filter((s) => s.name !== baseTag && s.position !== stmt.position);
            activeSprites.push({
              id: `spr_${crypto.randomUUID().slice(0, 6)}`,
              assetId,
              layerAssetIds: [],
              name: baseTag,
              position: stmt.position,
              scale: 1,
            });
          }
        }
      } else if (stmt.kind === "hide") {
        const baseTag = stmt.spriteName.split(" ")[0];
        activeSprites = activeSprites.filter((s) => s.name !== baseTag);
      } else if (stmt.kind === "dialogue") {
        const id = `node_${crypto.randomUUID().slice(0, 8)}`;
        const charInfo = stmt.speakerAlias ? charMap.get(stmt.speakerAlias) : undefined;
        const speaker = charInfo ? charInfo.displayName : stmt.speakerAlias ?? "";
        const transition = stmt.transition !== "NONE" ? stmt.transition : pendingTransition;
        const cameraEffect = stmt.cameraEffect !== "NONE" ? stmt.cameraEffect : pendingEffect;
        pushNode(
          {
            id,
            type: "DIALOGUE",
            data: {
              type: "DIALOGUE",
              speaker,
              speakerColor: charInfo?.color ?? null,
              text: stmt.text,
              backgroundAssetId: activeBgId,
              isUnlockableCG: activeBgIsCg,
              sprites: activeSprites.map((s) => ({ ...s })),
              voiceAssetId: pendingVoiceId,
              transition,
              cameraEffect,
            },
          },
          colOffset
        );
        pendingTransition = "NONE";
        pendingEffect = "NONE";
        pendingVoiceId = null;
        activeBgIsCg = false;
        linkTails(id);
        tails = [{ nodeId: id, handle: "default" }];
      } else if (stmt.kind === "assign") {
        const variable = ensureVariable(stmt.name, stmt.value);
        const id = `node_${crypto.randomUUID().slice(0, 8)}`;
        pushNode(
          {
            id,
            type: "VARIABLE_SET",
            data: { type: "VARIABLE_SET", variableId: variable.id, operation: stmt.operation, value: stmt.value },
          },
          colOffset
        );
        linkTails(id);
        tails = [{ nodeId: id, handle: "default" }];
      } else if (stmt.kind === "audio") {
        const assetId =
          stmt.action === "PLAY" ? resolveOrQueueAsset(stmt.assetName, [stmt.channel], stmt.line) : null;
        const id = `node_${crypto.randomUUID().slice(0, 8)}`;
        pushNode(
          {
            id,
            type: "AUDIO",
            data: { type: "AUDIO", channel: stmt.channel, action: stmt.action, assetId, loop: stmt.loop, volume: 0.8 },
          },
          colOffset
        );
        linkTails(id);
        tails = [{ nodeId: id, handle: "default" }];
      } else if (stmt.kind === "menu") {
        const id = `node_${crypto.randomUUID().slice(0, 8)}`;
        const choiceItems = stmt.choices.map((c) => {
          const condVar = c.condition ? ensureVariable(c.condition.variable, c.condition.value) : undefined;
          return {
            id: `choice-${crypto.randomUUID().slice(0, 6)}`,
            text: c.text,
            ...(condVar && c.condition
              ? {
                  conditionVariableId: condVar.id,
                  conditionOperator: c.condition.operator,
                  conditionValue: c.condition.value,
                }
              : {}),
          };
        });
        pushNode({ id, type: "CHOICE", data: { type: "CHOICE", prompt: stmt.prompt, choices: choiceItems } }, colOffset);
        linkTails(id);

        const mergedTails: { nodeId: string; handle: string }[] = [];
        stmt.choices.forEach((ch, idx) => {
          mergedTails.push(...compileSeq(ch.body, [{ nodeId: id, handle: choiceItems[idx].id }], colOffset + idx));
        });
        tails = mergedTails;
      } else if (stmt.kind === "if_chain") {
        let branchIn = [...tails];
        const mergedOut: { nodeId: string; handle: string }[] = [];
        stmt.branches.forEach((br, idx) => {
          const { trueTails, falseTails } = compileConditionExpr(br.condition, branchIn, colOffset + idx);
          mergedOut.push(...compileSeq(br.body, trueTails, colOffset + idx));
          branchIn = falseTails;
        });
        if (stmt.elseBody.length > 0) {
          mergedOut.push(...compileSeq(stmt.elseBody, branchIn, colOffset + stmt.branches.length));
        } else {
          mergedOut.push(...branchIn);
        }
        tails = mergedOut;
      } else if (stmt.kind === "jump") {
        for (const t of tails) {
          pendingJumps.push({ fromNodeId: t.nodeId, handle: t.handle, targetLabel: stmt.target, line: stmt.line });
        }
        tails = [];
      } else if (stmt.kind === "call") {
        const id = `node_${crypto.randomUUID().slice(0, 8)}`;
        pushNode({ id, type: "CALL", data: { type: "CALL", targetLabel: stmt.target } }, colOffset);
        linkTails(id);
        tails = [{ nodeId: id, handle: "default" }];
      } else if (stmt.kind === "return") {
        const id = `node_${crypto.randomUUID().slice(0, 8)}`;
        pushNode({ id, type: "RETURN", data: { type: "RETURN" } }, colOffset);
        linkTails(id);
        tails = [];
      } else if (stmt.kind === "imagemap") {
        const id = `node_${crypto.randomUUID().slice(0, 8)}`;
        const mapBgId = stmt.ground
          ? resolveOrQueueAsset(stmt.ground, ["BACKGROUND"], stmt.line)
          : activeBgId;
        const hotspotItems = stmt.hotspots.map((hs, idx) => ({
          id: `hs-${crypto.randomUUID().slice(0, 6)}`,
          label: `Explore ${hs.target} (#${idx + 1})`,
          x: hs.x,
          y: hs.y,
          width: hs.width,
          height: hs.height,
        }));
        pushNode(
          {
            id,
            type: "IMAGEMAP",
            data: {
              type: "IMAGEMAP",
              prompt: `Explore ${stmt.name}`,
              backgroundAssetId: mapBgId,
              hotspots: hotspotItems,
            },
          },
          colOffset
        );
        linkTails(id);
        stmt.hotspots.forEach((hs, idx) => {
          pendingJumps.push({
            fromNodeId: id,
            handle: hotspotItems[idx].id,
            targetLabel: hs.target,
            line: hs.line,
          });
        });
        tails = [];
      }
    }
    return tails;
  }

  for (const lbl of labelStmts) {
    activeBgId = null;
    activeBgIsCg = false;
    activeSprites = [];
    const beforeCount = nodes.length;
    compileSeq(lbl.body, []);
    if (nodes.length > beforeCount) {
      labelFirstNode.set(lbl.name, nodes[beforeCount].id);
    } else {
      const firstJump = lbl.body.find((s) => s.kind === "jump");
      if (firstJump && firstJump.kind === "jump") labelJumpAlias.set(lbl.name, firstJump.target);
    }
  }

  function resolveLabelNodeId(labelName: string): string | undefined {
    const visited = new Set<string>();
    let current: string | undefined = labelName;
    while (current && !visited.has(current)) {
      visited.add(current);
      const direct = labelFirstNode.get(current);
      if (direct) return direct;
      current = labelJumpAlias.get(current);
    }
    return undefined;
  }

  // Resolve `CALL` target labels directly into target node IDs
  for (const n of nodes) {
    if (n.data.type === "CALL") {
      const resolvedId = resolveLabelNodeId(n.data.targetLabel);
      if (resolvedId) {
        n.data.targetLabel = resolvedId;
      } else {
        warnings.push(`Call target label "${n.data.targetLabel}" not found.`);
      }
    }
  }

  for (const jmp of pendingJumps) {
    const targetId = resolveLabelNodeId(jmp.targetLabel);
    if (!targetId) {
      warnings.push(`Line ${jmp.line}: jump target label "${jmp.targetLabel}" not found.`);
      continue;
    }
    edges.push({
      id: `edge_${crypto.randomUUID().slice(0, 8)}`,
      sourceNodeId: jmp.fromNodeId,
      targetNodeId: targetId,
      sourceHandle: jmp.handle,
      label: null,
    });
  }

  const startNodeId = resolveLabelNodeId("start") ?? nodes[0]?.id ?? null;

  return {
    startNodeId,
    variables: Array.from(varMap.values()),
    nodes,
    edges,
    missingAssets: Array.from(missingMap.values()),
    warnings,
    detectedLabels: labelStmts.map((l) => l.name),
  };
}
