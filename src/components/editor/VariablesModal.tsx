"use client";

import { useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { useEditorStore } from "@/store/useEditorStore";
import type { VariableDefinition } from "@/lib/schemas/vn";

export function VariablesModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const variables = useEditorStore((s) => s.variables);
  const setVariables = useEditorStore((s) => s.setVariables);

  const [name, setName] = useState("");
  const [type, setType] = useState<VariableDefinition["type"]>("BOOLEAN");
  const [defaultBool, setDefaultBool] = useState(false);
  const [defaultNum, setDefaultNum] = useState(0);
  const [defaultStr, setDefaultStr] = useState("");

  if (!isOpen) return null;

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const cleanName = name.trim().replace(/\s+/g, "_");
    if (!cleanName) return;

    const defaultValue =
      type === "BOOLEAN"
        ? defaultBool
        : type === "NUMBER"
        ? Number(defaultNum) || 0
        : defaultStr;

    const nextVar: VariableDefinition = {
      id: `var_${crypto.randomUUID().slice(0, 8)}`,
      name: cleanName,
      type,
      defaultValue,
    };

    setVariables([...variables, nextVar]);
    setName("");
    setDefaultBool(false);
    setDefaultNum(0);
    setDefaultStr("");
  }

  function handleDelete(id: string) {
    setVariables(variables.filter((v) => v.id !== id));
  }
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-xl border border-zinc-800 bg-zinc-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <h2 className="text-base font-semibold text-zinc-100">Story Variables & Flags</h2>
          <button onClick={onClose} className="text-zinc-400 hover:text-zinc-200">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={handleAdd}
          className="flex flex-wrap items-end gap-2 border-b border-zinc-800 bg-zinc-950/60 px-5 py-3"
        >
          <div className="min-w-[160px] flex-1">
            <label className="mb-1 block text-[11px] text-zinc-400">Variable Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="has_key or affection"
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] text-zinc-400">Type</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as VariableDefinition["type"])}
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100"
            >
              <option value="BOOLEAN">Boolean (Flag)</option>
              <option value="NUMBER">Number</option>
              <option value="STRING">String</option>
            </select>
          </div>

          <div className="min-w-[120px]">
            <label className="mb-1 block text-[11px] text-zinc-400">Default Value</label>
            {type === "BOOLEAN" && (
              <select
                value={String(defaultBool)}
                onChange={(e) => setDefaultBool(e.target.value === "true")}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100"
              >
                <option value="false">false</option>
                <option value="true">true</option>
              </select>
            )}
            {type === "NUMBER" && (
              <input
                type="number"
                value={defaultNum}
                onChange={(e) => setDefaultNum(Number(e.target.value))}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100"
              />
            )}
            {type === "STRING" && (
              <input
                type="text"
                value={defaultStr}
                onChange={(e) => setDefaultStr(e.target.value)}
                placeholder="initial text"
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100"
              />
            )}
          </div>

          <button
            type="submit"
            className="flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
          >
            <Plus className="h-3.5 w-3.5" /> Add
          </button>
        </form>

        <div className="flex-1 overflow-y-auto p-5">
          {variables.length === 0 ? (
            <p className="py-10 text-center text-xs text-zinc-500">
              No variables defined yet. Add flags or counters above to use in conditions and choices.
            </p>
          ) : (
            <div className="space-y-2">
              {variables.map((v) => (
                <div
                  key={v.id}
                  className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono font-semibold text-indigo-400">{v.name}</span>
                    <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-300">
                      {v.type}
                    </span>
                    <span className="text-zinc-400">
                      Default: <strong className="text-zinc-200">{String(v.defaultValue)}</strong>
                    </span>
                  </div>
                  <button
                    onClick={() => handleDelete(v.id)}
                    className="text-zinc-500 hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
