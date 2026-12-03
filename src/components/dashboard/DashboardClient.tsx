"use client";

import { useState } from "react";
import Link from "next/link";
import { signOut } from "next-auth/react";
import { Plus, Trash2, Play, Edit3, LogOut, Copy, Check } from "lucide-react";
import type { VisibilityType } from "@/lib/schemas/vn";

export type DashboardProject = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  visibility: VisibilityType;
  updatedAt: string;
  nodeCount: number;
  assetCount: number;
};

const VISIBILITY_OPTIONS: { value: VisibilityType; label: string }[] = [
  { value: "PRIVATE", label: "Private (Only You)" },
  { value: "UNLISTED", label: "Unlisted (Anyone with Link)" },
  { value: "AUTH_REQUIRED", label: "Members Only (Login Required)" },
  { value: "PUBLIC", label: "Public (Listed & Playable)" },
];

export function DashboardClient({
  userName,
  initialProjects,
}: {
  userName: string;
  initialProjects: DashboardProject[];
}) {
  const [projects, setProjects] = useState(initialProjects);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<VisibilityType>("PRIVATE");
  const [creating, setCreating] = useState(false);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setCreating(true);

    const res = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, description: description || undefined, visibility }),
    });

    if (res.ok) {
      const { project } = await res.json();
      setProjects((prev) => [
        {
          id: project.id,
          title: project.title,
          slug: project.slug,
          description: project.description,
          visibility: project.visibility,
          updatedAt: project.updatedAt,
          nodeCount: 1,
          assetCount: 0,
        },
        ...prev,
      ]);
      setTitle("");
      setDescription("");
      setVisibility("PRIVATE");
      setIsModalOpen(false);
    }
    setCreating(false);
  }
  async function handleVisibilityChange(projectId: string, nextVis: VisibilityType) {
    setProjects((prev) =>
      prev.map((p) => (p.id === projectId ? { ...p, visibility: nextVis } : p))
    );
    await fetch(`/api/projects/${projectId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ visibility: nextVis }),
    });
  }

  async function handleDelete(projectId: string, projectTitle: string) {
    if (!confirm(`Delete "${projectTitle}" permanently?`)) return;
    const res = await fetch(`/api/projects/${projectId}`, { method: "DELETE" });
    if (res.ok) {
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
    }
  }

  function copyPlayLink(slug: string) {
    const url = `${window.location.origin}/play/${slug}`;
    navigator.clipboard.writeText(url);
    setCopiedSlug(slug);
    setTimeout(() => setCopiedSlug(null), 2000);
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="border-b border-zinc-800 bg-zinc-900/70 px-6 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight">VN Studio Dashboard</h1>
            <p className="text-xs text-zinc-400">Signed in as {userName}</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsModalOpen(true)}
              className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
            >
              <Plus className="h-4 w-4" /> New Visual Novel
            </button>
            <button
              onClick={() => signOut({ callbackUrl: "/login" })}
              className="flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-2 text-xs text-zinc-300 hover:bg-zinc-800"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-8">
        {projects.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-800 p-12 text-center">
            <p className="text-sm text-zinc-400">No visual novels yet.</p>
            <button
              onClick={() => setIsModalOpen(true)}
              className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
            >
              Create Your First Story
            </button>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((p) => (
              <div
                key={p.id}
                className="flex flex-col justify-between rounded-xl border border-zinc-800 bg-zinc-900 p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-semibold text-zinc-100">{p.title}</h2>
                    <button
                      onClick={() => handleDelete(p.id, p.title)}
                      title="Delete project"
                      className="text-zinc-500 hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-zinc-400">
                    {p.description || "No description provided."}
                  </p>
                  <div className="mt-3 flex gap-3 text-[11px] text-zinc-500">
                    <span>{p.nodeCount} nodes</span>
                    <span>•</span>
                    <span>{p.assetCount} assets</span>
                  </div>
                </div>

                <div className="mt-5 space-y-3 border-t border-zinc-800 pt-4">
                  <select
                    value={p.visibility}
                    onChange={(e) =>
                      handleVisibilityChange(p.id, e.target.value as VisibilityType)
                    }
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-200"
                  >
                    {VISIBILITY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  <div className="flex items-center gap-2">
                    <Link
                      href={`/editor/${p.id}`}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-indigo-600 py-2 text-xs font-medium text-white hover:bg-indigo-500"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> Open Editor
                    </Link>
                    <Link
                      href={`/play/${p.slug}`}
                      className="flex items-center justify-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
                    >
                      <Play className="h-3.5 w-3.5" /> Play
                    </Link>
                    <button
                      onClick={() => copyPlayLink(p.slug)}
                      title="Copy player link"
                      className="rounded-lg border border-zinc-700 p-2 text-zinc-300 hover:bg-zinc-800"
                    >
                      {copiedSlug === p.slug ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-xl border border-zinc-800 bg-zinc-900 p-6">
            <h3 className="text-lg font-semibold">New Visual Novel</h3>
            <form onSubmit={handleCreate} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs text-zinc-400">Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Echoes of Starlight"
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-400">Description</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="A sci-fi mystery..."
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-400">Access Visibility</label>
                <select
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as VisibilityType)}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
                >
                  {VISIBILITY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-lg border border-zinc-700 px-4 py-2 text-xs text-zinc-300 hover:bg-zinc-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  {creating ? "Creating..." : "Create Project"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
