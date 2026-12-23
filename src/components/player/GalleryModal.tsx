'use client'

import { useState } from 'react'
import { Image as ImageIcon, Trophy, Lock, X } from 'lucide-react'

export type GalleryCGItem = {
  assetId: string
  name: string
  url: string
}

export type EndingItem = {
  nodeId: string
  title: string
  subtitle: string
}

export function GalleryModal ({
  isOpen,
  cgs,
  unlockedCgIds,
  endings,
  unlockedEndingIds,
  onClose
}: {
  isOpen: boolean
  cgs: GalleryCGItem[]
  unlockedCgIds: Set<string>
  endings: EndingItem[]
  unlockedEndingIds: Set<string>
  onClose: () => void
}) {
  const [tab, setTab] = useState<'CGS' | 'ENDINGS'>('CGS')
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null)

  if (!isOpen) return null

  return (
    <div className='fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4'>
      <div className='flex max-h-[85vh] w-full max-w-3xl flex-col rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-100 shadow-2xl'>
        <div className='flex items-center justify-between border-b border-zinc-800 px-5 py-3.5'>
          <div className='flex items-center gap-2'>
            <button
              onClick={() => setTab('CGS')}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium ${
                tab === 'CGS'
                  ? 'bg-indigo-600 text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <ImageIcon className='h-3.5 w-3.5' />
              CG Gallery ({unlockedCgIds.size}/{cgs.length})
            </button>
            <button
              onClick={() => setTab('ENDINGS')}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium ${
                tab === 'ENDINGS'
                  ? 'bg-indigo-600 text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Trophy className='h-3.5 w-3.5' />
              Endings ({unlockedEndingIds.size}/{endings.length})
            </button>
          </div>
          <button
            onClick={onClose}
            className='text-zinc-400 hover:text-zinc-200'
          >
            <X className='h-4 w-4' />
          </button>
        </div>

        <div className='flex-1 overflow-y-auto p-5 text-xs'>
          {tab === 'CGS' ? (
            cgs.length === 0 ? (
              <p className='py-10 text-center text-zinc-500'>
                No unlockable CGs configured in this visual novel.
              </p>
            ) : (
              <div className='grid gap-3 sm:grid-cols-2 md:grid-cols-3'>
                {cgs.map(cg => {
                  const unlocked = unlockedCgIds.has(cg.assetId)
                  return (
                    <div
                      key={cg.assetId}
                      onClick={() => unlocked && setLightboxUrl(cg.url)}
                      className={`overflow-hidden rounded-lg border ${
                        unlocked
                          ? 'cursor-pointer border-zinc-700 bg-zinc-950 hover:border-indigo-500'
                          : 'border-zinc-800 bg-zinc-950/60'
                      }`}
                    >
                      {unlocked ? (
                        <img
                          src={cg.url}
                          alt={cg.name}
                          className='h-32 w-full object-cover'
                        />
                      ) : (
                        <div className='flex h-32 w-full flex-col items-center justify-center text-zinc-600'>
                          <Lock className='mb-1 h-5 w-5' />
                          <span>Locked CG</span>
                        </div>
                      )}
                      <div className='truncate px-3 py-2 text-[11px] text-zinc-300'>
                        {unlocked ? cg.name : '???'}
                      </div>
                    </div>
                  )
                })}
              </div>
            )
          ) : endings.length === 0 ? (
            <p className='py-10 text-center text-zinc-500'>
              No named endings configured in this visual novel.
            </p>
          ) : (
            <div className='space-y-2.5'>
              {endings.map((end, idx) => {
                const unlocked = unlockedEndingIds.has(end.nodeId)
                return (
                  <div
                    key={end.nodeId}
                    className={`rounded-lg border p-3.5 ${
                      unlocked
                        ? 'border-amber-500/40 bg-amber-950/20'
                        : 'border-zinc-800 bg-zinc-950/60 opacity-60'
                    }`}
                  >
                    <div className='flex items-center gap-2 font-semibold text-zinc-100'>
                      {unlocked ? (
                        <Trophy className='h-4 w-4 text-amber-400' />
                      ) : (
                        <Lock className='h-4 w-4 text-zinc-500' />
                      )}
                      <span>
                        #{idx + 1} — {unlocked ? end.title : 'Locked Ending'}
                      </span>
                    </div>
                    {unlocked && end.subtitle && (
                      <p className='mt-1 pl-6 text-zinc-300'>{end.subtitle}</p>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          className='fixed inset-0 z-60 flex items-center justify-center bg-black/95 p-6'
        >
          <img
            src={lightboxUrl}
            alt='Full CG'
            className='max-h-full max-w-full rounded-lg object-contain shadow-2xl'
          />
        </div>
      )}
    </div>
  )
}
