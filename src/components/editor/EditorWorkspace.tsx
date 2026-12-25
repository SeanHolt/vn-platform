"use client";

import Link from "next/link";
import {
  ArrowLeft,
  Save,
  Play,
  Image as ImageIcon,
  Variable,
  Palette,
  ListOrdered,
  GitFork,
  Plus,
  AlertTriangle,
  CheckCircle2,
  FileCode2,
} from "lucide-react";
import { useEditorStore } from "@/store/useEditorStore";
import { LinearEditor } from "./LinearEditor";
import { NodeGraphEditor } from "./NodeGraphEditor";
import { NodeInspector } from "./NodeInspector";
import { AssetManagerModal } from "./AssetManagerModal";
import { VariablesModal } from "./VariablesModal";
import { ThemeModal } from "./ThemeModal";
import { ValidationModal } from "./ValidationModal";
import { RenpyImportModal } from "./RenpyImportModal";
import { validateStoryGraph } from "@/lib/validateGraph";
import type { SceneNodeData } from "@/lib/schemas/vn";
import { useEffect, useMemo, useState } from "react";

type InitPayload = Parameters<
  ReturnType<typeof useEditorStore.getState>["initProject"]
>[0];

const NODE_BUTTONS: { type: SceneNodeData["type"]; label: string }[] = [
  { type: "DIALOGUE", label: "+ Dialogue" },
  { type: "CHOICE", label: "+ Choice" },
  { type: "VARIABLE_SET", label: "+ Set Var" },
  { type: "CONDITION", label: "+ Branch" },
  { type: "AUDIO", label: "+ Audio" },
  { type: "CUTSCENE", label: "+ Cutscene"},
  { type: "MINIGAME", label: "+ Minigame" },
  { type: "END", label: "+ Ending" },
  { type: "IMAGEMAP", label: "+ Image Map" },
];

export function EditorWorkspace({ initialData }: { initialData: InitPayload }) {
  const initProject = useEditorStore((s) => s.initProject);
  const title = useEditorStore((s) => s.title);
  const slug = useEditorStore((s) => s.slug);
  const activeMode = useEditorStore((s) => s.activeMode);
  const setActiveMode = useEditorStore((s) => s.setActiveMode);
  const addNode = useEditorStore((s) => s.addNode);
  const isDirty = useEditorStore((s) => s.isDirty);
  const isSaving = useEditorStore((s) => s.isSaving);
  const saveProject = useEditorStore((s) => s.saveProject);
  const nodes = useEditorStore((s) => s.nodes);
  const edges = useEditorStore((s) => s.edges);
  const variables = useEditorStore((s) => s.variables);
  const startNodeId = useEditorStore((s) => s.startNodeId);

  const issues = useMemo(
    () => validateStoryGraph(startNodeId, nodes, edges, variables),
    [startNodeId, nodes, edges, variables],
  );
  const [assetsOpen, setAssetsOpen] = useState(false);
  const [varsOpen, setVarsOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const [validatorOpen, setValidatorOpen] = useState(false);
  const [renpyOpen, setRenpyOpen] = useState(false);

  useEffect(() => {
    initProject(initialData);
  }, [initialData, initProject]);
  return (
    <div className="flex h-screen flex-col bg-zinc-950 text-zinc-100">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 bg-zinc-900 px-4 py-2.5">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            className="flex items-center gap-1 rounded-lg border border-zinc-700 px-2.5 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Dashboard
          </Link>
          <div>
            <h1 className="text-sm font-semibold">{title}</h1>
            <p className="text-[11px] text-zinc-400">
              {isDirty ? "Unsaved changes" : "All changes saved"}
            </p>
          </div>
        </div>

        <div className="flex items-center rounded-lg bg-zinc-950 p-1">
          <button
            onClick={() => setActiveMode("LINEAR")}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition ${
              activeMode === "LINEAR"
                ? "bg-indigo-600 text-white"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <ListOrdered className="h-3.5 w-3.5" /> Linear Blocks
          </button>
          <button
            onClick={() => setActiveMode("GRAPH")}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition ${
              activeMode === "GRAPH"
                ? "bg-indigo-600 text-white"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <GitFork className="h-3.5 w-3.5" /> Node Graph
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setAssetsOpen(true)}
            className="flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-200 hover:bg-zinc-800"
          >
            <ImageIcon className="h-3.5 w-3.5 text-indigo-400" /> Assets
          </button>
          <button
            onClick={() => setValidatorOpen(true)}
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs transition ${
              issues.length > 0
                ? "border-amber-700/70 bg-amber-950/40 text-amber-300 hover:bg-amber-900/40"
                : "border-zinc-700 text-emerald-400 hover:bg-zinc-800"
            }`}
          >
            {issues.length > 0 ? (
              <>
                <AlertTriangle className="h-3.5 w-3.5" /> {issues.length} Issue
                {issues.length > 1 ? "s" : ""}
              </>
            ) : (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" /> Valid
              </>
            )}
          </button>
          <button
            onClick={() => setVarsOpen(true)}
            className="flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-200 hover:bg-zinc-800"
          >
            <Variable className="h-3.5 w-3.5 text-emerald-400" /> Variables
          </button>
          <button
            onClick={() => setThemeOpen(true)}
            className="flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-200 hover:bg-zinc-800"
          >
            <Palette className="h-3.5 w-3.5 text-pink-400" /> Theme
          </button>
          <button
            onClick={() => setRenpyOpen(true)}
            className="flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-200 hover:bg-zinc-800"
          >
            <FileCode2 className="h-3.5 w-3.5 text-amber-400" /> Import .rpy
          </button>

          <Link
            href={`/play/${slug}`}
            target="_blank"
            className="flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-200 hover:bg-zinc-800"
          >
            <Play className="h-3.5 w-3.5" /> Preview
          </Link>
          <button
            onClick={() => saveProject()}
            disabled={isSaving || !isDirty}
            className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" /> {isSaving ? "Saving..." : "Save"}
          </button>
        </div>
      </header>

      <div className="flex items-center gap-2 border-b border-zinc-800 bg-zinc-900/50 px-4 py-2">
        <span className="flex items-center gap-1 text-[11px] font-medium text-zinc-400">
          <Plus className="h-3 w-3" /> Add Node:
        </span>
        {NODE_BUTTONS.map((btn) => (
          <button
            key={btn.type}
            onClick={() => addNode(btn.type)}
            className="rounded border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-[11px] text-zinc-200 hover:border-indigo-500 hover:text-indigo-300"
          >
            {btn.label}
          </button>
        ))}
      </div>

      <div className="flex min-h-0 flex-1">
        {activeMode === "LINEAR" ? <LinearEditor /> : <NodeGraphEditor />}
        <NodeInspector />
      </div>

      <AssetManagerModal
        isOpen={assetsOpen}
        onClose={() => setAssetsOpen(false)}
      />
      <VariablesModal isOpen={varsOpen} onClose={() => setVarsOpen(false)} />
      <ThemeModal isOpen={themeOpen} onClose={() => setThemeOpen(false)} />
      <ValidationModal
        isOpen={validatorOpen}
        issues={issues}
        onClose={() => setValidatorOpen(false)}
      />
      <RenpyImportModal
        isOpen={renpyOpen}
        onClose={() => setRenpyOpen(false)}
      />
    </div>
  );
}
