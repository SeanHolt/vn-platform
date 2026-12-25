"use client";

import { Bug, RotateCcw, X } from "lucide-react";
import type { VariableDefinition } from "@/lib/schemas/vn";
import type { VarMap } from "./SaveLoadModal";

export function VariableDebuggerModal({
  isOpen,
  definitions,
  values,
  onChangeValue,
  onResetAll,
  onClose,
}: {
  isOpen: boolean;
  definitions: VariableDefinition[];
  values: VarMap;
  onChangeValue: (varId: string, nextValue: boolean | number | string) => void;
  onResetAll: () => void;
  onClose: () => void;
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex max-h-[75vh] w-80 flex-col rounded-xl border border-emerald-500/40 bg-zinc-950/95 text-zinc-100 shadow-2xl backdrop-blur">
      <div className="flex items-center justify-between border-b border-zinc-800 px-3.5 py-2.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
          <Bug className="h-3.5 w-3.5" /> Live Variable Debugger
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onResetAll}
            title="Reset all variables to default values"
            className="flex items-center gap-1 rounded border border-zinc-700 px-2 py-0.5 text-[10px] text-zinc-300 hover:bg-zinc-800"
          >
            <RotateCcw className="h-2.5 w-2.5" /> Reset
          </button>
          <button onClick={onClose} className="text-zinc-400 hover:text-zinc-200">
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5 text-xs">
        {definitions.length === 0 ? (
          <p className="py-6 text-center text-[11px] text-zinc-500">
            No variables defined in this project.
          </p>
        ) : (
          definitions.map((def) => {
            const current = values[def.id] ?? def.defaultValue;
            return (
              <div
                key={def.id}
                className="rounded-lg border border-zinc-800 bg-zinc-900/90 p-2.5"
              >
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="font-mono font-semibold text-indigo-300">
                    {def.name}
                  </span>
                  <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[9px] text-zinc-400">
                    {def.type}
                  </span>
                </div>

                {def.type === "BOOLEAN" ? (
                  <button
                    type="button"
                    onClick={() => onChangeValue(def.id, !Boolean(current))}
                    className={`w-full rounded px-2.5 py-1 text-left font-mono text-[11px] font-semibold transition ${
                      Boolean(current)
                        ? "bg-emerald-950/80 text-emerald-300 border border-emerald-700"
                        : "bg-zinc-950 text-zinc-400 border border-zinc-700"
                    }`}
                  >
                    {String(Boolean(current))} (click to toggle)
                  </button>
                ) : def.type === "NUMBER" ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onChangeValue(def.id, Number(current || 0) - 1)}
                      className="rounded border border-zinc-700 bg-zinc-950 px-2 py-1 font-mono hover:bg-zinc-800"
                    >
                      -1
                    </button>
                    <input
                      type="number"
                      value={Number(current || 0)}
                      onChange={(e) => onChangeValue(def.id, Number(e.target.value) || 0)}
                      className="w-full rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-center font-mono text-zinc-100"
                    />
                    <button
                      type="button"
                      onClick={() => onChangeValue(def.id, Number(current || 0) + 1)}
                      className="rounded border border-zinc-700 bg-zinc-950 px-2 py-1 font-mono hover:bg-zinc-800"
                    >
                      +1
                    </button>
                  </div>
                ) : (
                  <input
                    type="text"
                    value={String(current ?? "")}
                    onChange={(e) => onChangeValue(def.id, e.target.value)}
                    className="w-full rounded border border-zinc-700 bg-zinc-950 px-2 py-1 font-mono text-zinc-100"
                  />
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
