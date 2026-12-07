"use client";

import { useEffect, useState } from "react";
import { Save, FolderOpen, Trash2, X } from "lucide-react";
import type { StageSprite } from "@/lib/schemas/vn";

export type VarMap = Record<string, boolean | number | string>;

export type HistoryEntry = {
  id: string;
  speaker: string;
  text: string;
  isChoice?: boolean;
};

export type SaveSnapshot = {
  slotIndex: number;
  label: string;
  savedAt: string;
  previewText: string;
  currentNodeId: string | null;
  variables: VarMap;
  activeBgId: string | null;
  activeBgmId: string | null;
  activeSprites: StageSprite[];
  history: HistoryEntry[];
};

const SLOT_COUNT = 6;

export function readSaveSlots(storageKey: string): (SaveSnapshot | null)[] {
  if (typeof window === "undefined") return Array(SLOT_COUNT).fill(null);
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return Array(SLOT_COUNT).fill(null);
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return Array(SLOT_COUNT).fill(null);
    return Array.from({ length: SLOT_COUNT }, (_, i) => parsed[i] ?? null);
  } catch {
    return Array(SLOT_COUNT).fill(null);
  }
}

export function writeSaveSlots(storageKey: string, slots: (SaveSnapshot | null)[]) {
  localStorage.setItem(storageKey, JSON.stringify(slots));
}
export function SaveLoadModal({
  isOpen,
  initialTab,
  storageKey,
  currentPreview,
  onClose,
  onSaveSlot,
  onLoadSlot,
}: {
  isOpen: boolean;
  initialTab: "SAVE" | "LOAD";
  storageKey: string;
  currentPreview: string;
  onClose: () => void;
  onSaveSlot: (slotIndex: number, label: string) => SaveSnapshot;
  onLoadSlot: (snapshot: SaveSnapshot) => void;
}) {
  const [tab, setTab] = useState<"SAVE" | "LOAD">(initialTab);
  const [slots, setSlots] = useState<(SaveSnapshot | null)[]>(() =>
    Array(SLOT_COUNT).fill(null)
  );
  const [draftLabels, setDraftLabels] = useState<string[]>(() =>
    Array.from({ length: SLOT_COUNT }, (_, i) => `Slot ${i + 1}`)
  );

  useEffect(() => {
    setTab(initialTab);
    if (isOpen) {
      const loaded = readSaveSlots(storageKey);
      setSlots(loaded);
      setDraftLabels(
        loaded.map((s, i) => s?.label || `Slot ${i + 1}`)
      );
    }
  }, [isOpen, initialTab, storageKey]);

  if (!isOpen) return null;

  function handleSave(idx: number) {
    const label = draftLabels[idx]?.trim() || `Slot ${idx + 1}`;
    const snap = onSaveSlot(idx, label);
    const next = [...slots];
    next[idx] = snap;
    setSlots(next);
    writeSaveSlots(storageKey, next);
  }

  function handleDelete(idx: number) {
    const next = [...slots];
    next[idx] = null;
    setSlots(next);
    writeSaveSlots(storageKey, next);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setTab("SAVE")}
              className={`rounded-md px-3 py-1 text-xs font-medium ${
                tab === "SAVE" ? "bg-indigo-600 text-white" : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              Save Game
            </button>
            <button
              onClick={() => setTab("LOAD")}
              className={`rounded-md px-3 py-1 text-xs font-medium ${
                tab === "LOAD" ? "bg-indigo-600 text-white" : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              Load Game
            </button>
          </div>
          <button onClick={onClose} className="text-zinc-400 hover:text-zinc-200">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-5 text-xs">
          {slots.map((slot, idx) => (
            <div
              key={idx}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-950 p-3"
            >
              <div className="min-w-0 flex-1">
                {tab === "SAVE" ? (
                  <input
                    type="text"
                    value={draftLabels[idx] ?? `Slot ${idx + 1}`}
                    onChange={(e) => {
                      const next = [...draftLabels];
                      next[idx] = e.target.value;
                      setDraftLabels(next);
                    }}
                    className="w-full max-w-[220px] rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs font-semibold text-zinc-100"
                  />
                ) : (
                  <div className="font-semibold text-zinc-200">
                    {slot ? slot.label : `Slot ${idx + 1} (Empty)`}
                  </div>
                )}

                {slot ? (
                  <>
                    <div className="mt-1 text-[10px] text-emerald-400">
                      Saved: {slot.savedAt}
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-zinc-400">
                      {slot.previewText}
                    </p>
                  </>
                ) : (
                  <p className="mt-1 text-[11px] text-zinc-500">
                    {tab === "SAVE" ? `Ready to save: "${currentPreview}"` : "No save data"}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2">
                {tab === "SAVE" ? (
                  <button
                    onClick={() => handleSave(idx)}
                    className="flex items-center gap-1 rounded bg-indigo-600 px-3 py-1.5 font-medium text-white hover:bg-indigo-500"
                  >
                    <Save className="h-3.5 w-3.5" /> {slot ? "Overwrite" : "Save"}
                  </button>
                ) : (
                  <button
                    disabled={!slot}
                    onClick={() => {
                      if (slot) {
                        onLoadSlot(slot);
                        onClose();
                      }
                    }}
                    className="flex items-center gap-1 rounded bg-indigo-600 px-3 py-1.5 font-medium text-white hover:bg-indigo-500 disabled:opacity-40"
                  >
                    <FolderOpen className="h-3.5 w-3.5" /> Load
                  </button>
                )}

                {slot && (
                  <button
                    onClick={() => handleDelete(idx)}
                    title="Delete save slot"
                    className="rounded border border-zinc-800 p-1.5 text-zinc-500 hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
