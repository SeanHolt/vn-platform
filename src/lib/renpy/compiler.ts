import type {
  EditorAsset,
  EditorEdge,
  EditorNode
} from '@/store/useEditorStore'
import type {
  AssetType,
  StageSprite,
  VariableDefinition
} from '@/lib/schemas/vn'
import { parseRenpyScript, type RpyStmt } from './parser'

export type MissingAssetSpec = {
  placeholderId: string
  name: string
  type: AssetType
}

export type CompiledRenpyProject = {
  startNodeId: string | null
  variables: VariableDefinition[]
  nodes: EditorNode[]
  edges: EditorEdge[]
  missingAssets: MissingAssetSpec[]
  warnings: string[]
  detectedLabels: string[]
}

function normalizeKey (raw: string): string {
  return raw
    .toLowerCase()
    .replace(/^.*[\\/]/, '')
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
}

function cleanDisplayLabel (raw: string): string {
  return raw
    .replace(/^.*[\\/]/, '')
    .replace(/\.[a-z0-9]+$/i, '')
    .trim()
}

export function compileRenpyToProject (
  source: string,
  existingAssets: EditorAsset[],
  existingVariables: VariableDefinition[]
): CompiledRenpyProject {
  const { statements, warnings } = parseRenpyScript(source)

  const charMap = new Map<string, string>()
  const varMap = new Map<string, VariableDefinition>(
    existingVariables.map(v => [v.name, v])
  )
  const missingMap = new Map<string, MissingAssetSpec>()

  function resolveOrQueueAsset (
    rawName: string | null,
    allowedTypes: AssetType[],
    line: number
  ): string | null {
    if (!rawName) return null
    const target = normalizeKey(rawName)
    const found = existingAssets.find(
      a =>
        allowedTypes.includes(a.type) && normalizeKey(a.name).includes(target)
    )
    if (found) return found.id

    const primaryType = allowedTypes[0]
    const key = `${primaryType}:${target}`
    let spec = missingMap.get(key)
    if (!spec) {
      spec = {
        placeholderId: `pending_${primaryType.toLowerCase()}_${target}`,
        name: cleanDisplayLabel(rawName) || target,
        type: primaryType
      }
      missingMap.set(key, spec)
      warnings.push(
        `Line ${line}: Missing ${primaryType} "${spec.name}" — a dummy placeholder file will be auto-created on import.`
      )
    }
    return spec.placeholderId
  }

  function ensureVariable (
    name: string,
    sampleValue: boolean | number | string
  ): VariableDefinition {
    const existing = varMap.get(name)
    if (existing) return existing
    const type =
      typeof sampleValue === 'boolean'
        ? 'BOOLEAN'
        : typeof sampleValue === 'number'
        ? 'NUMBER'
        : 'STRING'
    const created: VariableDefinition = {
      id: `var_${crypto.randomUUID().slice(0, 8)}`,
      name,
      type,
      defaultValue: sampleValue
    }
    varMap.set(name, created)
    return created
  }

  // First pass: collect top-level definitions & labels
  const labelStmts: { name: string; body: RpyStmt[] }[] = []
  const topLoose: RpyStmt[] = []

  for (const stmt of statements) {
    if (stmt.kind === 'define_char') {
      charMap.set(stmt.alias, stmt.displayName)
    } else if (stmt.kind === 'default_var') {
      ensureVariable(stmt.name, stmt.value)
    } else if (stmt.kind === 'label') {
      labelStmts.push({ name: stmt.name, body: stmt.body })
    } else {
      topLoose.push(stmt)
    }
  }

  if (topLoose.length > 0 && labelStmts.length === 0) {
    labelStmts.push({ name: 'start', body: topLoose })
  }

  // Prioritize `start` (and its immediate jump target) first so linear `order` matches story entry
  const startLabel = labelStmts.find(l => l.name === 'start')
  const firstJump = startLabel?.body.find(s => s.kind === 'jump')
  const firstTargetName = firstJump?.kind === 'jump' ? firstJump.target : null

  labelStmts.sort((a, b) => {
    const rank = (name: string) =>
      name === 'start' ? 0 : name === firstTargetName ? 1 : 2
    return rank(a.name) - rank(b.name)
  })

  const nodes: EditorNode[] = []
  const edges: EditorEdge[] = []
  const labelFirstNode = new Map<string, string>()
  const labelJumpAlias = new Map<string, string>()
  const pendingJumps: {
    fromNodeId: string
    handle: string
    targetLabel: string
    line: number
  }[] = []

  let activeBgId: string | null = null
  let activeSprites: StageSprite[] = []

  function pushNode (
    node: Omit<EditorNode, 'order' | 'posX' | 'posY'>,
    colOffset = 0
  ): string {
    const order = nodes.length
    const full: EditorNode = {
      ...node,
      order,
      posX: 120 + (order % 5) * 270,
      posY: 100 + Math.floor(order / 5) * 200 + colOffset * 140
    }
    nodes.push(full)
    return full.id
  }

  function compileSeq (
    seq: RpyStmt[],
    incoming: { nodeId: string; handle: string }[],
    colOffset = 0
  ): { nodeId: string; handle: string }[] {
    let tails = [...incoming]

    function linkTails (targetId: string) {
      for (const t of tails) {
        edges.push({
          id: `edge_${crypto.randomUUID().slice(0, 8)}`,
          sourceNodeId: t.nodeId,
          targetNodeId: targetId,
          sourceHandle: t.handle,
          label: null
        })
      }
      tails = []
    }

    for (const stmt of seq) {
      if (stmt.kind === 'define_char') {
        charMap.set(stmt.alias, stmt.displayName)
      } else if (stmt.kind === 'default_var') {
        ensureVariable(stmt.name, stmt.value)
      } else if (stmt.kind === 'scene') {
        activeBgId = resolveOrQueueAsset(
          stmt.assetName,
          ['BACKGROUND'],
          stmt.line
        )
        activeSprites = []
      } else if (stmt.kind === 'show') {
        const assetId = resolveOrQueueAsset(
          stmt.spriteName,
          ['SPRITE'],
          stmt.line
        )
        if (assetId) {
          const baseTag = stmt.spriteName.split(' ')[0]
          activeSprites = activeSprites.filter(
            s => s.name !== baseTag && s.position !== stmt.position
          )
          activeSprites.push({
            id: `spr_${crypto.randomUUID().slice(0, 6)}`,
            assetId,
            name: baseTag,
            position: stmt.position,
            scale: 1
          })
        }
      } else if (stmt.kind === 'hide') {
        const baseTag = stmt.spriteName.split(' ')[0]
        activeSprites = activeSprites.filter(s => s.name !== baseTag)
      } else if (stmt.kind === 'dialogue') {
        const id = `node_${crypto.randomUUID().slice(0, 8)}`
        const speaker = stmt.speakerAlias
          ? charMap.get(stmt.speakerAlias) ?? stmt.speakerAlias
          : ''
        pushNode(
          {
            id,
            type: 'DIALOGUE',
            data: {
              type: 'DIALOGUE',
              speaker,
              text: stmt.text,
              backgroundAssetId: activeBgId,
              isUnlockableCG: false,
              sprites: activeSprites.map(s => ({ ...s })),
              voiceAssetId: null,
              transition: 'NONE',
              cameraEffect: 'NONE'
            }
          },
          colOffset
        )
        linkTails(id)
        tails = [{ nodeId: id, handle: 'default' }]
      } else if (stmt.kind === 'assign') {
        const variable = ensureVariable(stmt.name, stmt.value)
        const id = `node_${crypto.randomUUID().slice(0, 8)}`
        pushNode(
          {
            id,
            type: 'VARIABLE_SET',
            data: {
              type: 'VARIABLE_SET',
              variableId: variable.id,
              operation: stmt.operation,
              value: stmt.value
            }
          },
          colOffset
        )
        linkTails(id)
        tails = [{ nodeId: id, handle: 'default' }]
      } else if (stmt.kind === 'audio') {
        const assetId =
          stmt.action === 'PLAY'
            ? resolveOrQueueAsset(stmt.assetName, [stmt.channel], stmt.line)
            : null

        const id = `node_${crypto.randomUUID().slice(0, 8)}`
        pushNode(
          {
            id,
            type: 'AUDIO',
            data: {
              type: 'AUDIO',
              channel: stmt.channel,
              action: stmt.action,
              assetId,
              loop: stmt.loop,
              volume: 0.8
            }
          },
          colOffset
        )
        linkTails(id)
        tails = [{ nodeId: id, handle: 'default' }]
      } else if (stmt.kind === 'menu') {
        const id = `node_${crypto.randomUUID().slice(0, 8)}`
        const choiceItems = stmt.choices.map(c => ({
          id: `choice-${crypto.randomUUID().slice(0, 6)}`,
          text: c.text
        }))
        pushNode(
          {
            id,
            type: 'CHOICE',
            data: {
              type: 'CHOICE',
              prompt: stmt.prompt,
              choices: choiceItems
            }
          },
          colOffset
        )
        linkTails(id)

        const mergedTails: { nodeId: string; handle: string }[] = []
        stmt.choices.forEach((ch, idx) => {
          const branchTails = compileSeq(
            ch.body,
            [{ nodeId: id, handle: choiceItems[idx].id }],
            colOffset + idx
          )
          mergedTails.push(...branchTails)
        })
        tails = mergedTails
      } else if (stmt.kind === 'if') {
        const variable = ensureVariable(stmt.variable, stmt.value)
        const id = `node_${crypto.randomUUID().slice(0, 8)}`
        pushNode(
          {
            id,
            type: 'CONDITION',
            data: {
              type: 'CONDITION',
              variableId: variable.id,
              operator: stmt.operator,
              value: stmt.value
            }
          },
          colOffset
        )
        linkTails(id)

        const thenTails = compileSeq(
          stmt.thenBody,
          [{ nodeId: id, handle: 'true' }],
          colOffset
        )
        const elseTails =
          stmt.elseBody.length > 0
            ? compileSeq(
                stmt.elseBody,
                [{ nodeId: id, handle: 'false' }],
                colOffset + 1
              )
            : [{ nodeId: id, handle: 'false' }]
        tails = [...thenTails, ...elseTails]
      } else if (stmt.kind === 'jump') {
        for (const t of tails) {
          pendingJumps.push({
            fromNodeId: t.nodeId,
            handle: t.handle,
            targetLabel: stmt.target,
            line: stmt.line
          })
        }
        tails = []
      } else if (stmt.kind === 'return') {
        tails = []
      }
    }

    return tails
  }

  for (const lbl of labelStmts) {
    activeBgId = null
    activeSprites = []
    const beforeCount = nodes.length
    compileSeq(lbl.body, [])
    if (nodes.length > beforeCount) {
      labelFirstNode.set(lbl.name, nodes[beforeCount].id)
    } else {
      const firstJump = lbl.body.find(s => s.kind === 'jump')
      if (firstJump && firstJump.kind === 'jump') {
        labelJumpAlias.set(lbl.name, firstJump.target)
      }
    }
  }

  function resolveLabelNodeId (labelName: string): string | undefined {
    const visited = new Set<string>()
    let current: string | undefined = labelName
    while (current && !visited.has(current)) {
      visited.add(current)
      const direct = labelFirstNode.get(current)
      if (direct) return direct
      current = labelJumpAlias.get(current)
    }
    return undefined
  }

  for (const jmp of pendingJumps) {
    const targetId = resolveLabelNodeId(jmp.targetLabel)
    if (!targetId) {
      warnings.push(
        `Line ${jmp.line}: jump target label "${jmp.targetLabel}" not found.`
      )
      continue
    }
    edges.push({
      id: `edge_${crypto.randomUUID().slice(0, 8)}`,
      sourceNodeId: jmp.fromNodeId,
      targetNodeId: targetId,
      sourceHandle: jmp.handle,
      label: null
    })
  }

  const startNodeId = resolveLabelNodeId('start') ?? nodes[0]?.id ?? null

  return {
    startNodeId,
    variables: Array.from(varMap.values()),
    nodes,
    edges,
    warnings,
    detectedLabels: labelStmts.map(l => l.name),
    missingAssets: Array.from(missingMap.values())
  }
}
