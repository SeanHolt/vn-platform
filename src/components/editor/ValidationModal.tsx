"use client";

import { AlertTriangle, CheckCircle2, XCircle, X, ArrowUpRight } from "lucide-react";
import { useEditorStore } from "@/store/useEditorStore";
import type { ValidationIssue } from "@/lib/validateGraph";

export function ValidationModal({
  isOpen,
  issues,
  onClose,
}: {
  isOpen: boolean;
  issues: ValidationIssue[];
  onClose: () => void;
}) {
  const selectNode = useEditorStore((s) => s.selectNode);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="flex max-h-[80vh] w-full max-w-xl flex-col rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-3.5">
          <h2 className="text-sm font-semibold">Story Flow & Reachability Check</h2>
          <button onClick={onClose} className="text-zinc-400 hover:text-zinc-200">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-5 text-xs">
          {issues.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <CheckCircle2 className="mb-2 h-8 w-8 text-emerald-400" />
              <p className="font-medium text-zinc-200">All clear!</p>
              <p className="mt-1 text-zinc-400">
                Every node is reachable and all choice/condition branches are wired.
              </p>
            </div>
          ) : (
            issues.map((issue) => (
              <div
                key={issue.id}
                className={`flex items-center justify-between gap-3 rounded-lg border p-3 ${
                  issue.severity === "error"
                    ? "border-rose-900/60 bg-rose-950/30"
                    : "border-amber-900/60 bg-amber-950/30"
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {issue.severity === "error" ? (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  )}
                  <span className="text-zinc-200">{issue.message}</span>
                </div>

                {issue.nodeId && (
                  <button
                    onClick={() => {
                      selectNode(issue.nodeId);
                      onClose();
                    }}
                    className="flex shrink-0 items-center gap-1 rounded border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-[11px] text-zinc-200 hover:border-indigo-500"
                  >
                    Inspect <ArrowUpRight className="h-3 w-3" />
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}