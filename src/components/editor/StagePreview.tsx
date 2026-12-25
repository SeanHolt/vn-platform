'use client'

import { useMemo } from 'react'
import { Eye } from 'lucide-react'
import { useEditorStore } from '@/store/useEditorStore'
import { buildVarLookup, interpolateText } from '@/lib/interpolate'

export function StagePreview () {
  const nodes = useEditorStore(s => s.nodes)
  const selectedNodeId = useEditorStore(s => s.selectedNodeId)
  const assets = useEditorStore(s => s.assets)
  const variables = useEditorStore(s => s.variables)

  const varLookup = useMemo(() => buildVarLookup(variables), [variables])

  const assetMap = useMemo(() => new Map(assets.map(a => [a.id, a])), [assets])

  const selectedNode = nodes.find(n => n.id === selectedNodeId)

  const resolvedBg = useMemo(() => {
    if (!selectedNode) return null
    if (
      selectedNode.data.type === 'DIALOGUE' &&
      selectedNode.data.backgroundAssetId
    ) {
      return assetMap.get(selectedNode.data.backgroundAssetId) ?? null
    }

    const sorted = [...nodes].sort((a, b) => a.order - b.order)
    const idx = sorted.findIndex(n => n.id === selectedNode.id)
    for (let i = idx - 1; i >= 0; i -= 1) {
      const prev = sorted[i]
      if (prev.data.type === 'DIALOGUE' && prev.data.backgroundAssetId) {
        return assetMap.get(prev.data.backgroundAssetId) ?? null
      }
    }
    return null
  }, [selectedNode, nodes, assetMap])

  if (!selectedNode || selectedNode.data.type !== 'DIALOGUE') {
    return null
  }

  const resolvedBgUrl =
    resolvedBg && resolvedBg.type !== 'VIDEO' ? resolvedBg.url : null
  const resolvedVideoUrl =
    resolvedBg && resolvedBg.type === 'VIDEO' ? resolvedBg.url : null

  const { speaker, text, sprites, transition, cameraEffect } = selectedNode.data
  const stageAnimKey = `${selectedNode.id}-${transition}-${cameraEffect}`

  return (
    <div className='border-b border-zinc-800 bg-zinc-950 p-3'>
      <div className='mb-1.5 flex items-center justify-between text-[10px] font-medium text-zinc-400'>
        <span className='flex items-center gap-1'>
          <Eye className='h-3 w-3 text-indigo-400' /> Live Stage Preview
        </span>
        <span>16:9</span>
      </div>

      <div
        key={stageAnimKey}
        className={`relative aspect-video w-full overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900 bg-cover bg-center ${
          transition !== 'NONE' ? `vn-trans-${transition}` : ''
        } ${cameraEffect === 'SHAKE' ? 'vn-fx-SHAKE' : ''}`}
        style={
          resolvedBgUrl
            ? { backgroundImage: `url(${resolvedBgUrl})` }
            : undefined
        }
      >
        {resolvedVideoUrl && (
          <video
            src={resolvedVideoUrl}
            autoPlay
            loop
            muted
            playsInline
            className='pointer-events-none absolute inset-0 h-full w-full object-cover'
          />
        )}

        {cameraEffect === 'FLASH' && (
          <div className='vn-fx-FLASH absolute inset-0 z-10' />
        )}

        <div className='pointer-events-none absolute inset-x-0 bottom-0 flex h-4/5 items-end justify-around px-2'>
          {(['LEFT', 'CENTER', 'RIGHT'] as const).map(pos => {
            const spr = sprites.find(s => s.position === pos)
            const layerIds = spr ? [spr.assetId, ...(spr.layerAssetIds ?? [])] : []
            const layerUrls = layerIds
              .map(id => assetMap.get(id)?.url)
              .filter((u): u is string => Boolean(u))
            return (
              <div
                key={pos}
                className='relative flex h-full w-1/3 items-end justify-center'
              >
                {layerUrls.map((url, idx) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={`${pos}-${idx}`}
                    src={url}
                    alt=''
                    style={{ transform: `scale(${spr?.scale ?? 1})` }}
                    className={`${
                      idx === 0 ? 'relative' : 'absolute bottom-0'
                    } max-h-full origin-bottom object-contain drop-shadow`}
                  />
                ))}
              </div>
            )
          })}
        </div>

        <div className='absolute inset-x-1.5 bottom-1.5 rounded border border-white/10 bg-zinc-950/90 px-2 py-1.5 backdrop-blur-sm'>
          {speaker && (
            <div className='mb-0.5 text-[9px] font-semibold text-indigo-300'>
              {interpolateText(speaker, varLookup)}
            </div>
          )}
          <p className='line-clamp-2 text-[9px] leading-tight text-zinc-200'>
            {text ? interpolateText(text, varLookup) : 'Dialogue preview...'}
          </p>
        </div>
      </div>
    </div>
  )
}
