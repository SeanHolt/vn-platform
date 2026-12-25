"use client";

import { useMemo, useState } from "react";
import {
  FileCode2,
  Upload,
  AlertTriangle,
  CheckCircle2,
  X,
} from "lucide-react";
import { useEditorStore } from "@/store/useEditorStore";
import { compileRenpyToProject } from "@/lib/renpy/compiler";

const SAMPLE_RPY = `define e = Character("Eileen")
default met_eileen = False

label start:
    e "Welcome! Ready to test the Ren'Py importer?"
    menu:
        "Yes, let's go!":
            $ met_eileen = True
            jump happy_path
        "Maybe later.":
            jump quiet_path

label happy_path:
    e "Awesome! Your choice updated the met_eileen flag."
    return

label quiet_path:
    "You decided to take a quiet stroll instead."
    return`;

export function RenpyImportModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const projectId = useEditorStore((s) => s.projectId);
  const assets = useEditorStore((s) => s.assets);
  const variables = useEditorStore((s) => s.variables);
  const addAsset = useEditorStore((s) => s.addAsset);
  const importCompiledGraph = useEditorStore((s) => s.importCompiledGraph);

  const [sourceText, setSourceText] = useState("");
  const [loadedFiles, setLoadedFiles] = useState<string[]>([]);
  const [importMode, setImportMode] = useState<"REPLACE" | "APPEND">("REPLACE");
  const [importing, setImporting] = useState(false);

  const compiled = useMemo(() => {
    if (!sourceText.trim()) return null;
    return compileRenpyToProject(sourceText, assets, variables);
  }, [sourceText, assets, variables]);

  if (!isOpen) return null;

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const files = Array.from(fileList);
    const contents = await Promise.all(files.map((f) => f.text()));
    const combined = files
      .map((f, idx) => `# --- File: ${f.name} ---\n${contents[idx]}`)
      .join("\n\n");

    setLoadedFiles(files.map((f) => f.name));
    setSourceText(combined);
    e.target.value = "";
  }

  async function handleConfirmImport() {
    if (!compiled || compiled.nodes.length === 0 || !projectId) return;
    setImporting(true);

    let resolvedNodes = compiled.nodes;

    if (compiled.missingAssets.length > 0) {
      const res = await fetch("/api/assets/dummy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          items: compiled.missingAssets.map((m) => ({
            name: m.name,
            type: m.type,
          })),
        }),
      });

      if (res.ok) {
        const { assets: created } = await res.json();
        const idReplaceMap = new Map<string, string>();
        compiled.missingAssets.forEach((spec, idx) => {
          const realAsset = created[idx];
          if (realAsset) {
            idReplaceMap.set(spec.placeholderId, realAsset.id);
            addAsset(realAsset);
          }
        });

        resolvedNodes = compiled.nodes.map((node) => {
          if (node.data.type === "DIALOGUE") {
            return {
              ...node,
              data: {
                ...node.data,
                backgroundAssetId: node.data.backgroundAssetId
                  ? (idReplaceMap.get(node.data.backgroundAssetId) ??
                    node.data.backgroundAssetId)
                  : null,
                sprites: node.data.sprites.map((sp) => ({
                  ...sp,
                  assetId: idReplaceMap.get(sp.assetId) ?? sp.assetId,
                  layerAssetIds: (sp.layerAssetIds ?? []).map(
                    (lid) => idReplaceMap.get(lid) ?? lid,
                  ),
                })),
              },
            };
          }
          if (node.data.type === "AUDIO" && node.data.assetId) {
            return {
              ...node,
              data: {
                ...node.data,
                assetId:
                  idReplaceMap.get(node.data.assetId) ?? node.data.assetId,
              },
            };
          }
          return node;
        });
      }
    }

    importCompiledGraph({
      mode: importMode,
      startNodeId: compiled.startNodeId,
      variables: compiled.variables,
      nodes: resolvedNodes,
      edges: compiled.edges,
    });
    setImporting(false);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <FileCode2 className="h-4 w-4 text-indigo-400" />
            <h2 className="text-sm font-semibold">
              Import Ren&apos;Py Script (.rpy)
            </h2>
          </div>
          <button
            onClick={onClose}
            className="text-zinc-400 hover:text-zinc-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 bg-zinc-950/60 px-5 py-3 text-xs">
          <div className="flex items-center gap-2">
            <label className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 font-medium text-white hover:bg-indigo-500">
              <Upload className="h-3.5 w-3.5" /> Select .rpy File(s)
              <input
                type="file"
                accept=".rpy,text/plain"
                multiple
                onChange={handleFileSelect}
                className="hidden"
              />
            </label>
            <button
              type="button"
              onClick={() => {
                setLoadedFiles(["sample.rpy"]);
                setSourceText(SAMPLE_RPY);
              }}
              className="rounded-lg border border-zinc-700 px-3 py-1.5 text-zinc-300 hover:bg-zinc-800"
            >
              Load Sample Script
            </button>
          </div>

          {loadedFiles.length > 0 && (
            <span className="text-[11px] text-zinc-400">
              Loaded: {loadedFiles.join(", ")}
            </span>
          )}
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
          <div>
            <label className="mb-1.5 block text-zinc-400">
              Ren&apos;Py Script Source (paste directly or upload .rpy files
              above)
            </label>
            <textarea
              rows={9}
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              placeholder='define e = Character("Eileen")&#10;label start:&#10;    e "Hello world!"'
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 p-3 font-mono text-[11px] text-zinc-100 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {compiled && (
            <div className="space-y-3 rounded-lg border border-zinc-800 bg-zinc-950 p-3.5">
              <div className="flex flex-wrap items-center gap-4 text-[11px]">
                <span className="flex items-center gap-1 font-medium text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {compiled.nodes.length} nodes, {compiled.edges.length} edges,{" "}
                  {compiled.variables.length} variables
                </span>
                {compiled.detectedLabels.length > 0 && (
                  <span className="text-zinc-400">
                    Labels: {compiled.detectedLabels.join(", ")}
                  </span>
                )}
              </div>

              {compiled.warnings.length > 0 && (
                <div className="max-h-32 space-y-1 overflow-y-auto rounded border border-amber-900/60 bg-amber-950/30 p-2.5 text-[11px] text-amber-200">
                  <div className="flex items-center gap-1 font-semibold text-amber-400">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Import Notes ({compiled.warnings.length})
                  </div>
                  {compiled.warnings.map((w, i) => (
                    <p key={i} className="leading-snug">
                      • {w}
                    </p>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800 bg-zinc-950/60 px-5 py-3.5 text-xs">
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-1.5 text-zinc-300">
              <input
                type="radio"
                name="rpyImportMode"
                checked={importMode === "REPLACE"}
                onChange={() => setImportMode("REPLACE")}
              />
              Replace existing scenes
            </label>
            <label className="flex items-center gap-1.5 text-zinc-300">
              <input
                type="radio"
                name="rpyImportMode"
                checked={importMode === "APPEND"}
                onChange={() => setImportMode("APPEND")}
              />
              Append to project
            </label>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-zinc-700 px-3.5 py-1.5 text-zinc-300 hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!compiled || compiled.nodes.length === 0 || importing}
              onClick={handleConfirmImport}
              className="rounded-lg bg-indigo-600 px-4 py-1.5 font-medium text-white hover:bg-indigo-500 disabled:opacity-40"
            >
              {importing
                ? "Generating Dummy Assets..."
                : `Import ${
                    compiled ? `${compiled.nodes.length} Nodes` : "Script"
                  }`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
