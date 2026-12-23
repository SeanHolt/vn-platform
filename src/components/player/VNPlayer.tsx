'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import {
  RotateCcw,
  Save,
  FolderOpen,
  Volume2,
  VolumeX,
  Edit3,
  History,
  X,
  FastForward,
  Gauge,
  ChevronsRight,
  Zap
} from 'lucide-react'
import { Trophy } from 'lucide-react'
import {
  GalleryModal,
  type EndingItem,
  type GalleryCGItem
} from './GalleryModal'

import type {
  AssetType,
  SceneNodeData,
  StageSprite,
  VariableDefinition
} from '@/lib/schemas/vn'
import {
  SaveLoadModal,
  type HistoryEntry,
  type SaveSnapshot,
  type VarMap
} from './SaveLoadModal'
import { buildVarLookup, interpolateText } from '@/lib/interpolate'

export type PlayerStory = {
  projectId: string
  title: string
  authorName: string
  isAuthor: boolean
  startNodeId: string | null
  variables: VariableDefinition[]
  assets: { id: string; name: string; type: AssetType; url: string }[]
  nodes: { id: string; order: number; data: SceneNodeData }[]
  edges: {
    id: string
    sourceNodeId: string
    targetNodeId: string
    sourceHandle: string | null
  }[]
}

function evaluateCondition (
  actual: boolean | number | string | undefined,
  operator: '==' | '!=' | '>' | '<' | '>=' | '<=',
  expected: boolean | number | string
): boolean {
  if (actual === undefined) return false
  switch (operator) {
    case '==':
      return actual === expected
    case '!=':
      return actual !== expected
    case '>':
      return Number(actual) > Number(expected)
    case '<':
      return Number(actual) < Number(expected)
    case '>=':
      return Number(actual) >= Number(expected)
    case '<=':
      return Number(actual) <= Number(expected)
  }
}
const TEXT_SPEEDS = [
  { label: 'Normal', delayMs: 22 },
  { label: 'Fast', delayMs: 8 },
  { label: 'Instant', delayMs: 0 }
] as const
const SKIP_MODES = ['OFF', 'READ', 'ALL'] as const
type SkipMode = typeof SKIP_MODES[number]

export function VNPlayer ({ story }: { story: PlayerStory }) {
  const sortedNodes = useMemo(
    () => [...story.nodes].sort((a, b) => a.order - b.order),
    [story.nodes]
  )
  const nodeMap = useMemo(
    () => new Map(sortedNodes.map(n => [n.id, n])),
    [sortedNodes]
  )
  const assetMap = useMemo(
    () => new Map(story.assets.map(a => [a.id, a])),
    [story.assets]
  )

  const initialVars = useMemo(() => {
    const map: VarMap = {}
    for (const v of story.variables) map[v.id] = v.defaultValue
    return map
  }, [story.variables])

  const [vars, setVars] = useState<VarMap>(initialVars)
  const [currentNodeId, setCurrentNodeId] = useState<string | null>(null)
  const [activeBgId, setActiveBgId] = useState<string | null>(null)
  const [activeBgmId, setActiveBgmId] = useState<string | null>(null)
  const [activeSprites, setActiveSprites] = useState<StageSprite[]>([])
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [historyOpen, setHistoryOpen] = useState(false)
  const [visibleChars, setVisibleChars] = useState(0)
  const [isEnded, setIsEnded] = useState(false)
  const [muted, setMuted] = useState(false)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [saveModal, setSaveModal] = useState<{
    open: boolean
    tab: 'SAVE' | 'LOAD'
  }>({
    open: false,
    tab: 'SAVE'
  })
  const [speedIdx, setSpeedIdx] = useState(0)
  const [autoPlay, setAutoPlay] = useState(false)
  const [skipMode, setSkipMode] = useState<SkipMode>('OFF')
  const [seenNodeIds, setSeenNodeIds] = useState<Set<string>>(() => {
    if (typeof window === 'undefined') return new Set()
    try {
      const raw = localStorage.getItem(`vn_seen_${story.projectId}`)
      return raw ? new Set(JSON.parse(raw) as string[]) : new Set()
    } catch {
      return new Set()
    }
  })
  const [galleryOpen, setGalleryOpen] = useState(false)
  const [unlockedEnding, setUnlockedEnding] = useState<{
    title: string
    subtitle: string
  } | null>(null)
  const [unlockedCgIds, setUnlockedCgIds] = useState<Set<string>>(() => {
    if (typeof window === 'undefined') return new Set()
    try {
      const raw = localStorage.getItem(`vn_cgs_${story.projectId}`)
      return raw ? new Set(JSON.parse(raw) as string[]) : new Set()
    } catch {
      return new Set()
    }
  })
  const [unlockedEndingIds, setUnlockedEndingIds] = useState<Set<string>>(
    () => {
      if (typeof window === 'undefined') return new Set()
      try {
        const raw = localStorage.getItem(`vn_endings_${story.projectId}`)
        return raw ? new Set(JSON.parse(raw) as string[]) : new Set()
      } catch {
        return new Set()
      }
    }
  )

  const allCgs = useMemo<GalleryCGItem[]>(() => {
    const map = new Map<string, GalleryCGItem>()
    for (const n of sortedNodes) {
      if (
        n.data.type === 'DIALOGUE' &&
        n.data.isUnlockableCG &&
        n.data.backgroundAssetId
      ) {
        const asset = assetMap.get(n.data.backgroundAssetId)
        if (asset && !map.has(asset.id)) {
          map.set(asset.id, {
            assetId: asset.id,
            name: asset.name,
            url: asset.url
          })
        }
      }
    }
    return Array.from(map.values())
  }, [sortedNodes, assetMap])

  const allEndings = useMemo<EndingItem[]>(
    () =>
      sortedNodes
        .filter(n => n.data.type === 'END')
        .map(n => ({
          nodeId: n.id,
          title: n.data.type === 'END' ? n.data.endingTitle : 'Ending',
          subtitle: n.data.type === 'END' ? n.data.endingSubtitle : ''
        })),
    [sortedNodes]
  )

  const unlockCg = useCallback(
    (assetId: string) => {
      setUnlockedCgIds(prev => {
        if (prev.has(assetId)) return prev
        const next = new Set(prev)
        next.add(assetId)
        localStorage.setItem(
          `vn_cgs_${story.projectId}`,
          JSON.stringify(Array.from(next))
        )
        setStatusMsg('New Gallery CG Unlocked!')
        setTimeout(() => setStatusMsg(null), 2500)
        return next
      })
    },
    [story.projectId]
  )

  const unlockEnding = useCallback(
    (nodeId: string) => {
      setUnlockedEndingIds(prev => {
        if (prev.has(nodeId)) return prev
        const next = new Set(prev)
        next.add(nodeId)
        localStorage.setItem(
          `vn_endings_${story.projectId}`,
          JSON.stringify(Array.from(next))
        )
        return next
      })
    },
    [story.projectId]
  )

  const bgmRef = useRef<HTMLAudioElement | null>(null)
  const storageKey = `vn_saves_v2_${story.projectId}`
  const quickSaveKey = `vn_quicksave_${story.projectId}`
  const currentNode = currentNodeId ? nodeMap.get(currentNodeId) : null
  const currentSpeed = TEXT_SPEEDS[speedIdx]
  const isCurrentNodeSeen = currentNodeId
    ? seenNodeIds.has(currentNodeId)
    : false

  const markNodeSeen = useCallback(
    (nodeId: string) => {
      setSeenNodeIds(prev => {
        if (prev.has(nodeId)) return prev
        const next = new Set(prev)
        next.add(nodeId)
        try {
          localStorage.setItem(
            `vn_seen_${story.projectId}`,
            JSON.stringify(Array.from(next))
          )
        } catch {
          // ignore quota errors
        }
        return next
      })
    },
    [story.projectId]
  )
  const varLookup = useMemo(
    () => buildVarLookup(story.variables, vars),
    [story.variables, vars]
  )
  const fullDialogueText =
    currentNode?.data.type === 'DIALOGUE'
      ? interpolateText(currentNode.data.text || '...', varLookup)
      : ''
  const isTyping =
    currentNode?.data.type === 'DIALOGUE' &&
    visibleChars < fullDialogueText.length

  useEffect(() => {
    if (currentNode?.data.type !== 'DIALOGUE') return
    if (currentSpeed.delayMs === 0) {
      setVisibleChars(fullDialogueText.length)
      return
    }
    setVisibleChars(0)
    const timer = setInterval(() => {
      setVisibleChars(prev => {
        if (prev >= fullDialogueText.length) {
          clearInterval(timer)
          return prev
        }
        return prev + 1
      })
    }, currentSpeed.delayMs)
    return () => clearInterval(timer)
  }, [
    currentNodeId,
    currentNode?.data.type,
    fullDialogueText,
    currentSpeed.delayMs
  ])

  useEffect(() => {
    if (currentNode?.data.type !== 'DIALOGUE') return
    setVisibleChars(0)
    const timer = setInterval(() => {
      setVisibleChars(prev => {
        if (prev >= fullDialogueText.length) {
          clearInterval(timer)
          return prev
        }
        return prev + 1
      })
    }, 22)
    return () => clearInterval(timer)
  }, [currentNodeId, currentNode?.data.type, fullDialogueText])

  const playSfx = useCallback(
    (assetId: string | null, volume = 0.8) => {
      if (!assetId || muted) return
      const asset = assetMap.get(assetId)
      if (!asset) return
      const audio = new Audio(asset.url)
      audio.volume = volume
      audio.play().catch(() => null)
    },
    [assetMap, muted]
  )

  const findNextNodeId = useCallback(
    (fromId: string, handle: string | null): string | null => {
      const edge = story.edges.find(
        e =>
          e.sourceNodeId === fromId &&
          (e.sourceHandle ?? 'default') === (handle ?? 'default')
      )
      if (edge) return edge.targetNodeId
      if (handle && handle !== 'default') return null

      // Only fall back to linear order if the project has no graph edges at all
      if (story.edges.length > 0) return null

      const idx = sortedNodes.findIndex(n => n.id === fromId)
      return idx >= 0 && idx + 1 < sortedNodes.length
        ? sortedNodes[idx + 1].id
        : null
    },
    [story.edges, sortedNodes]
  )
  const stepEngine = useCallback(
    (startId: string | null, workingVars: VarMap, resetHistory = false) => {
      let cursor = startId
      let nextVars = { ...workingVars }
      let safety = 0

      while (cursor && safety < 100) {
        safety += 1
        const node = nodeMap.get(cursor)
        if (!node) break

        if (node.data.type === 'VARIABLE_SET') {
          const { variableId, operation, value } = node.data
          const prev = nextVars[variableId]
          if (operation === 'SET') nextVars[variableId] = value
          if (operation === 'ADD')
            nextVars[variableId] = Number(prev || 0) + Number(value)
          if (operation === 'SUBTRACT')
            nextVars[variableId] = Number(prev || 0) - Number(value)
          if (operation === 'TOGGLE') nextVars[variableId] = !Boolean(prev)
          cursor = findNextNodeId(node.id, 'default')
          continue
        }

        if (node.data.type === 'CONDITION') {
          const passed = evaluateCondition(
            nextVars[node.data.variableId],
            node.data.operator,
            node.data.value
          )
          cursor = findNextNodeId(node.id, passed ? 'true' : 'false')
          continue
        }

        if (node.data.type === 'AUDIO') {
          if (node.data.channel === 'BGM') {
            setActiveBgmId(
              node.data.action === 'PLAY' ? node.data.assetId : null
            )
          } else if (node.data.action === 'PLAY') {
            playSfx(node.data.assetId, node.data.volume)
          }
          cursor = findNextNodeId(node.id, 'default')
          continue
        }
        if (node.data.type === 'END') {
          const liveLookup = buildVarLookup(story.variables, nextVars)
          unlockEnding(node.id)
          setUnlockedEnding({
            title: interpolateText(node.data.endingTitle, liveLookup),
            subtitle: interpolateText(node.data.endingSubtitle, liveLookup)
          })
          setVars(nextVars)
          setCurrentNodeId(node.id)
          setUnlockedEnding(null)
          setIsEnded(false)
          return
        }

        if (node.data.type === 'DIALOGUE') {
          if (node.data.backgroundAssetId)
            setActiveBgId(node.data.backgroundAssetId)
          if (node.data.backgroundAssetId && node.data.isUnlockableCG) {
            unlockCg(node.data.backgroundAssetId)
          }
          setActiveSprites(node.data.sprites)
          if (node.data.voiceAssetId) playSfx(node.data.voiceAssetId, 1)
          const liveLookup = buildVarLookup(story.variables, nextVars)
          const entry: HistoryEntry = {
            id: `${node.id}-${Date.now()}`,
            speaker: interpolateText(
              node.data.speaker || 'Narrator',
              liveLookup
            ),
            text: interpolateText(node.data.text || '...', liveLookup)
          }
          setHistory(prev => (resetHistory ? [entry] : [...prev, entry]))
        } else if (resetHistory) {
          setHistory([])
        }
        markNodeSeen(node.id)

        setVars(nextVars)
        setCurrentNodeId(node.id)
        setIsEnded(false)
        return
      }

      if (resetHistory) setHistory([])
      setVars(nextVars)
      setCurrentNodeId(null)
      setIsEnded(true)
    },
    [findNextNodeId, nodeMap, playSfx, story.variables, markNodeSeen]
  )

  const handleAdvanceDialogue = useCallback(() => {
    if (currentNode?.data.type !== 'DIALOGUE') return
    if (isTyping) {
      setVisibleChars(fullDialogueText.length)
      return
    }
    stepEngine(findNextNodeId(currentNode.id, 'default'), vars)
  }, [
    currentNode,
    isTyping,
    fullDialogueText.length,
    stepEngine,
    findNextNodeId,
    vars
  ])
  useEffect(() => {
    if (!autoPlay) return
    if (historyOpen || saveModal.open) return

    if (isEnded || currentNode?.data.type === 'CHOICE') {
      setAutoPlay(false)
      return
    }

    if (currentNode?.data.type !== 'DIALOGUE' || isTyping) return

    const autoTimer = setTimeout(() => {
      stepEngine(findNextNodeId(currentNode.id, 'default'), vars)
    }, 1800)

    return () => clearTimeout(autoTimer)
  }, [
    autoPlay,
    historyOpen,
    saveModal.open,
    isEnded,
    currentNode,
    isTyping,
    stepEngine,
    findNextNodeId,
    vars
  ])
  useEffect(() => {
    if (skipMode === 'OFF') return
    if (historyOpen || saveModal.open) return

    if (isEnded || currentNode?.data.type === 'CHOICE') {
      setSkipMode('OFF')
      return
    }

    if (currentNode?.data.type !== 'DIALOGUE') return

    if (skipMode === 'READ' && !isCurrentNodeSeen) {
      setSkipMode('OFF')
      setStatusMsg('Stopped at unread dialogue')
      setTimeout(() => setStatusMsg(null), 2000)
      return
    }

    const skipTimer = setTimeout(() => {
      stepEngine(findNextNodeId(currentNode.id, 'default'), vars)
    }, 120)

    return () => clearTimeout(skipTimer)
  }, [
    skipMode,
    historyOpen,
    saveModal.open,
    isEnded,
    currentNode,
    isCurrentNodeSeen,
    stepEngine,
    findNextNodeId,
    vars
  ])

  useEffect(() => {
    const entry = story.startNodeId ?? sortedNodes[0]?.id ?? null
    stepEngine(entry, initialVars, true)
  }, [story.startNodeId, sortedNodes, initialVars, stepEngine])

  useEffect(() => {
    const el = bgmRef.current
    if (!el) return
    const bgmAsset = activeBgmId ? assetMap.get(activeBgmId) : null
    if (!bgmAsset || muted) {
      el.pause()
      return
    }
    if (el.src !== window.location.origin + bgmAsset.url) {
      el.src = bgmAsset.url
    }
    el.play().catch(() => null)
  }, [activeBgmId, assetMap, muted])
  const handleQuickSave = useCallback(() => {
    const snap = buildSlotSnapshot(-1, 'Quick Save')
    localStorage.setItem(quickSaveKey, JSON.stringify(snap))
    setStatusMsg('Quick Saved (F5)')
    setTimeout(() => setStatusMsg(null), 2000)
  }, [buildSlotSnapshot, quickSaveKey])

  const handleQuickLoad = useCallback(() => {
    const raw = localStorage.getItem(quickSaveKey)
    if (!raw) {
      setStatusMsg('No Quick Save found')
      setTimeout(() => setStatusMsg(null), 2000)
      return
    }
    const snap = JSON.parse(raw) as SaveSnapshot
    applySlotSnapshot(snap)
    setStatusMsg('Quick Loaded (F9)')
    setTimeout(() => setStatusMsg(null), 2000)
  }, [quickSaveKey])

  useEffect(() => {
    function onKeyDown (e: KeyboardEvent) {
      if (historyOpen || saveModal.open) {
        if (e.key === 'Escape') {
          setHistoryOpen(false)
          setSaveModal(prev => ({ ...prev, open: false }))
        }
        return
      }
      if (e.key === 'F5') {
        e.preventDefault()
        handleQuickSave()
        return
      }
      if (e.key === 'F9') {
        e.preventDefault()
        handleQuickLoad()
        return
      }
      if (
        (e.key === ' ' || e.key === 'Enter') &&
        currentNode?.data.type === 'DIALOGUE'
      ) {
        e.preventDefault()
        setSkipMode('OFF')
        handleAdvanceDialogue()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [
    historyOpen,
    saveModal.open,
    currentNode?.data.type,
    handleAdvanceDialogue,
    handleQuickSave,
    handleQuickLoad
  ])
  function restartStory () {
    const entry = story.startNodeId ?? sortedNodes[0]?.id ?? null
    setAutoPlay(false)
    setSkipMode('OFF')
    setUnlockedEnding(null)
    setActiveBgId(null)
    setActiveBgmId(null)
    setActiveSprites([])
    stepEngine(entry, initialVars, true)
  }

  const currentPreviewText =
    currentNode?.data.type === 'DIALOGUE'
      ? `${currentNode.data.speaker || 'Narrator'}: ${
          currentNode.data.text || '...'
        }`
      : currentNode?.data.type === 'CHOICE'
      ? `Choice: ${currentNode.data.prompt}`
      : isEnded
      ? 'The End'
      : 'Scene'

  function buildSlotSnapshot (slotIndex: number, label: string): SaveSnapshot {
    const snap: SaveSnapshot = {
      slotIndex,
      label,
      savedAt: new Date().toLocaleString(),
      previewText: currentPreviewText,
      currentNodeId,
      variables: vars,
      activeBgId,
      activeBgmId,
      activeSprites,
      history
    }
    setStatusMsg(`Saved to ${label}`)
    setTimeout(() => setStatusMsg(null), 2000)
    return snap
  }

  function applySlotSnapshot (snap: SaveSnapshot) {
    setVars(snap.variables)
    setActiveBgId(snap.activeBgId)
    setActiveBgmId(snap.activeBgmId)
    setActiveSprites(snap.activeSprites)
    setHistory(snap.history ?? [])
    setIsEnded(!snap.currentNodeId)
    setCurrentNodeId(snap.currentNodeId)
    setStatusMsg(`Loaded ${snap.label}`)
    setTimeout(() => setStatusMsg(null), 2000)
  }

  const bgUrl = activeBgId ? assetMap.get(activeBgId)?.url : null

  return (
    <div className='relative flex h-screen w-full flex-col overflow-hidden bg-zinc-950 text-zinc-100 select-none'>
      <audio ref={bgmRef} loop />

      <header className='z-20 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-black/75 px-4 py-2 backdrop-blur'>
        <div>
          <h1 className='text-sm font-semibold'>{story.title}</h1>
          <p className='text-[11px] text-zinc-400'>by {story.authorName}</p>
        </div>
        <div className='flex items-center gap-2 text-xs'>
          {statusMsg && <span className='text-emerald-400'>{statusMsg}</span>}
          <button
            onClick={() => setAutoPlay(a => !a)}
            title='Toggle hands-free auto-advance'
            className={`flex items-center gap-1 rounded border px-2.5 py-1 transition ${
              autoPlay
                ? 'border-indigo-500 bg-indigo-600/30 text-indigo-300'
                : 'border-zinc-700 hover:bg-zinc-800'
            }`}
          >
            <FastForward className='h-3.5 w-3.5' />{' '}
            {autoPlay ? 'Auto: On' : 'Auto'}
          </button>
          <button
            onClick={() => {
              setAutoPlay(false)
              setSkipMode(m =>
                m === 'OFF' ? 'READ' : m === 'READ' ? 'ALL' : 'OFF'
              )
            }}
            title='Cycle Skip Mode: Off -> Skip Read -> Skip All'
            className={`flex items-center gap-1 rounded border px-2.5 py-1 transition ${
              skipMode !== 'OFF'
                ? 'border-amber-500 bg-amber-600/30 text-amber-300'
                : 'border-zinc-700 hover:bg-zinc-800'
            }`}
          >
            <ChevronsRight className='h-3.5 w-3.5' />
            {skipMode === 'OFF'
              ? 'Skip'
              : skipMode === 'READ'
              ? 'Skip: Read'
              : 'Skip: All'}
          </button>
          <button
            onClick={handleQuickSave}
            title='Quick Save (F5)'
            className='flex items-center gap-1 rounded border border-zinc-700 px-2 py-1 hover:bg-zinc-800'
          >
            <Zap className='h-3.5 w-3.5 text-amber-400' /> Q.Save
          </button>
          <button
            onClick={handleQuickLoad}
            title='Quick Load (F9)'
            className='rounded border border-zinc-700 px-2 py-1 hover:bg-zinc-800'
          >
            Q.Load
          </button>

          <button
            onClick={() => setSpeedIdx(i => (i + 1) % TEXT_SPEEDS.length)}
            title='Cycle typewriter text speed'
            className='flex items-center gap-1 rounded border border-zinc-700 px-2.5 py-1 hover:bg-zinc-800'
          >
            <Gauge className='h-3.5 w-3.5' /> {currentSpeed.label}
          </button>
          <button
            onClick={() => setGalleryOpen(true)}
            className='flex items-center gap-1 rounded border border-zinc-700 px-2.5 py-1 hover:bg-zinc-800'
          >
            <Trophy className='h-3.5 w-3.5 text-amber-400' /> Gallery
          </button>
          <button
            onClick={() => setGalleryOpen(true)}
            className='flex items-center gap-1 rounded border border-zinc-700 px-2.5 py-1 hover:bg-zinc-800'
          >
            <Trophy className='h-3.5 w-3.5 text-amber-400' /> Gallery
          </button>

          <button
            onClick={() => setHistoryOpen(true)}
            className='flex items-center gap-1 rounded border border-zinc-700 px-2.5 py-1 hover:bg-zinc-800'
          >
            <History className='h-3.5 w-3.5' /> Backlog
          </button>
          <button
            onClick={() => setSaveModal({ open: true, tab: 'SAVE' })}
            className='flex items-center gap-1 rounded border border-zinc-700 px-2.5 py-1 hover:bg-zinc-800'
          >
            <Save className='h-3.5 w-3.5' /> Save
          </button>
          <button
            onClick={() => setSaveModal({ open: true, tab: 'LOAD' })}
            className='flex items-center gap-1 rounded border border-zinc-700 px-2.5 py-1 hover:bg-zinc-800'
          >
            <FolderOpen className='h-3.5 w-3.5' /> Load
          </button>
          <button
            onClick={restartStory}
            className='flex items-center gap-1 rounded border border-zinc-700 px-2.5 py-1 hover:bg-zinc-800'
          >
            <RotateCcw className='h-3.5 w-3.5' /> Restart
          </button>
          <button
            onClick={() => setMuted(m => !m)}
            className='rounded border border-zinc-700 p-1.5 hover:bg-zinc-800'
          >
            {muted ? (
              <VolumeX className='h-3.5 w-3.5 text-rose-400' />
            ) : (
              <Volume2 className='h-3.5 w-3.5' />
            )}
          </button>
          {story.isAuthor && (
            <Link
              href={`/editor/${story.projectId}`}
              className='flex items-center gap-1 rounded bg-indigo-600 px-2.5 py-1 font-medium text-white hover:bg-indigo-500'
            >
              <Edit3 className='h-3.5 w-3.5' /> Editor
            </Link>
          )}
        </div>
      </header>

      <div
        key={currentNodeId ?? 'stage'}
        className={`relative flex-1 bg-cover bg-center ${
          currentNode?.data.type === 'DIALOGUE' &&
          currentNode.data.transition !== 'NONE'
            ? `vn-trans-${currentNode.data.transition}`
            : ''
        } ${
          currentNode?.data.type === 'DIALOGUE' &&
          currentNode.data.cameraEffect === 'SHAKE'
            ? 'vn-fx-SHAKE'
            : ''
        }`}
        style={bgUrl ? { backgroundImage: `url(${bgUrl})` } : undefined}
      >
        {currentNode?.data.type === 'DIALOGUE' &&
          currentNode.data.cameraEffect === 'FLASH' && (
            <div className='vn-fx-FLASH absolute inset-0 z-20' />
          )}
        <div className='pointer-events-none absolute inset-x-0 bottom-0 flex h-4/5 items-end justify-around px-8'>
          {(['LEFT', 'CENTER', 'RIGHT'] as const).map(pos => {
            const spr = activeSprites.find(s => s.position === pos)
            const url = spr ? assetMap.get(spr.assetId)?.url : null
            return (
              <div
                key={pos}
                className='flex h-full w-1/3 items-end justify-center'
              >
                {url && (
                  <img
                    src={url}
                    alt={spr?.name || ''}
                    style={{ transform: `scale(${spr?.scale ?? 1})` }}
                    className='max-h-full origin-bottom object-contain drop-shadow-2xl'
                  />
                )}
              </div>
            )
          })}
        </div>

        {isEnded ? (
          <div className='absolute inset-0 flex flex-col items-center justify-center bg-black/80 p-6 text-center'>
            <p className='text-2xl font-bold tracking-wide text-amber-300'>
              {unlockedEnding ? unlockedEnding.title : 'The End'}
            </p>
            {unlockedEnding?.subtitle && (
              <p className='mt-2 max-w-md text-sm text-zinc-300'>
                {unlockedEnding.subtitle}
              </p>
            )}
            <div className='mt-5 flex gap-3'>
              <button
                onClick={() => setGalleryOpen(true)}
                className='rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm font-medium text-zinc-200 hover:bg-zinc-800'
              >
                View Gallery & Endings
              </button>
              <button
                onClick={restartStory}
                className='rounded-lg bg-indigo-600 px-5 py-2 text-sm font-medium text-white hover:bg-indigo-500'
              >
                Play Again
              </button>
            </div>
          </div>
        ) : currentNode?.data.type === 'CHOICE' ? (
          <div className='absolute inset-0 flex flex-col items-center justify-center bg-black/60 p-6'>
            <div className='w-full max-w-lg space-y-3 rounded-xl border border-white/15 bg-zinc-900/95 p-6 shadow-2xl'>
              <p className='text-center text-base font-medium text-zinc-100'>
                {interpolateText(currentNode.data.prompt, varLookup)}
              </p>
              <div className='space-y-2 pt-2'>
                {currentNode.data.choices
                  .filter(ch =>
                    ch.conditionVariableId &&
                    ch.conditionOperator &&
                    ch.conditionValue !== undefined
                      ? evaluateCondition(
                          vars[ch.conditionVariableId],
                          ch.conditionOperator,
                          ch.conditionValue
                        )
                      : true
                  )
                  .map(ch => {
                    const label = interpolateText(ch.text, varLookup)
                    return (
                      <button
                        key={ch.id}
                        onClick={() => {
                          setHistory(prev => [
                            ...prev,
                            {
                              id: `${ch.id}-${Date.now()}`,
                              speaker: 'Choice',
                              text: label,
                              isChoice: true
                            }
                          ])
                          stepEngine(
                            findNextNodeId(currentNode.id, ch.id),
                            vars
                          )
                        }}
                        className='w-full rounded-lg border border-indigo-500/40 bg-indigo-950/50 px-4 py-2.5 text-left text-sm text-zinc-100 transition hover:border-indigo-400 hover:bg-indigo-600'
                      >
                        {label}
                      </button>
                    )
                  })}
              </div>
            </div>
          </div>
        ) : currentNode?.data.type === 'DIALOGUE' ? (
          <div
            onClick={handleAdvanceDialogue}
            className='absolute inset-x-4 bottom-4 mx-auto max-w-4xl cursor-pointer rounded-xl border border-white/15 bg-zinc-950/90 p-5 shadow-2xl backdrop-blur'
          >
            {currentNode.data.speaker && (
              <div className='mb-1.5 inline-block rounded bg-indigo-600/20 px-2.5 py-0.5 text-xs font-semibold text-indigo-300'>
                {interpolateText(currentNode.data.speaker, varLookup)}
              </div>
            )}

            <p className='min-h-[3.5rem] whitespace-pre-wrap text-sm leading-relaxed text-zinc-100'>
              {fullDialogueText.slice(0, visibleChars)}
            </p>
            <div className='mt-2 text-right text-[11px] text-zinc-400'>
              {isTyping
                ? 'Click to finish typing...'
                : 'Click or press Space to continue ▸'}
            </div>
          </div>
        ) : null}
      </div>

      {historyOpen && (
        <div className='fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4'>
          <div className='flex max-h-[80vh] w-full max-w-2xl flex-col rounded-xl border border-zinc-800 bg-zinc-900 shadow-2xl'>
            <div className='flex items-center justify-between border-b border-zinc-800 px-5 py-3.5'>
              <h2 className='text-sm font-semibold'>Dialogue Backlog</h2>
              <button
                onClick={() => setHistoryOpen(false)}
                className='text-zinc-400 hover:text-zinc-200'
              >
                <X className='h-4 w-4' />
              </button>
            </div>
            <div className='flex-1 space-y-3 overflow-y-auto p-5 text-xs'>
              {history.length === 0 ? (
                <p className='py-8 text-center text-zinc-500'>
                  No dialogue recorded yet.
                </p>
              ) : (
                history.map(item => (
                  <div
                    key={item.id}
                    className={`rounded-lg border p-3 ${
                      item.isChoice
                        ? 'border-indigo-500/30 bg-indigo-950/30'
                        : 'border-zinc-800 bg-zinc-950'
                    }`}
                  >
                    <div className='mb-1 font-semibold text-indigo-400'>
                      {item.speaker}
                    </div>
                    <p className='whitespace-pre-wrap text-zinc-200'>
                      {item.text}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      <SaveLoadModal
        isOpen={saveModal.open}
        initialTab={saveModal.tab}
        storageKey={storageKey}
        currentPreview={currentPreviewText}
        onClose={() => setSaveModal(prev => ({ ...prev, open: false }))}
        onSaveSlot={buildSlotSnapshot}
        onLoadSlot={applySlotSnapshot}
      />
      <GalleryModal
        isOpen={galleryOpen}
        cgs={allCgs}
        unlockedCgIds={unlockedCgIds}
        endings={allEndings}
        unlockedEndingIds={unlockedEndingIds}
        onClose={() => setGalleryOpen(false)}
      />
    </div>
  )
}
