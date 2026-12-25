"use client";

import { useState } from "react";
import { Upload, Trash2, X, Music, RefreshCw } from "lucide-react";
import { useEditorStore } from "@/store/useEditorStore";
import type { AssetType } from "@/lib/schemas/vn";

const ASSET_TABS: { type: AssetType; label: string; accept: string }[] = [
  {
    type: "BACKGROUND",
    label: "Backgrounds",
    accept: "image/png,image/jpeg,image/webp,image/gif",
  },
  {
    type: "SPRITE",
    label: "Character Sprites",
    accept: "image/png,image/jpeg,image/webp,image/gif",
  },
  {
    type: "VIDEO",
    label: "Videos (.webm/.mp4)",
    accept: "video/webm,video/mp4",
  },
  {
    type: "BGM",
    label: "Background Music",
    accept: "audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/webm",
  },
  {
    type: "SFX",
    label: "Sound Effects",
    accept: "audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/webm",
  },
];

export function AssetManagerModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const projectId = useEditorStore((s) => s.projectId);
  const assets = useEditorStore((s) => s.assets);
  const addAsset = useEditorStore((s) => s.addAsset);
  const replaceAsset = useEditorStore((s) => s.replaceAsset);
  const removeAsset = useEditorStore((s) => s.removeAsset);

  const [activeTab, setActiveTab] = useState<AssetType>("BACKGROUND");
  const [customName, setCustomName] = useState("");
  const [uploading, setUploading] = useState(false);
  const [replacingId, setReplacingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const currentTab = ASSET_TABS.find((t) => t.type === activeTab)!;
  const filteredAssets = assets.filter((a) => a.type === activeTab);

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !projectId) return;
    setError(null);
    setUploading(true);

    const formData = new FormData();
    formData.append("file", file);
    formData.append("projectId", projectId);
    formData.append("type", activeTab);
    if (customName.trim()) formData.append("name", customName.trim());

    const res = await fetch("/api/upload", { method: "POST", body: formData });
    const data = await res.json();

    if (!res.ok) {
      setError(data.error || "Upload failed");
    } else {
      addAsset(data.asset);
      setCustomName("");
    }
    setUploading(false);
    e.target.value = "";
  }

  async function handleDelete(assetId: string) {
    const res = await fetch(`/api/assets/${assetId}`, { method: "DELETE" });
    if (res.ok) removeAsset(assetId);
  }
  async function handleReplaceFile(
    assetId: string,
    e: React.ChangeEvent<HTMLInputElement>,
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setReplacingId(assetId);

    const formData = new FormData();
    formData.append("file", file);

    const res = await fetch(`/api/assets/${assetId}`, {
      method: "PUT",
      body: formData,
    });
    const data = await res.json();

    if (!res.ok) {
      setError(data.error || "Replacement failed");
    } else {
      replaceAsset(data.asset);
    }
    setReplacingId(null);
    e.target.value = "";
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="flex max-h-[85vh] w-full max-w-3xl flex-col rounded-xl border border-zinc-800 bg-zinc-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <h2 className="text-base font-semibold text-zinc-100">
            Project Asset Library
          </h2>
          <button
            onClick={onClose}
            className="text-zinc-400 hover:text-zinc-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex border-b border-zinc-800 px-5 pt-2">
          {ASSET_TABS.map((tab) => (
            <button
              key={tab.type}
              onClick={() => {
                setActiveTab(tab.type);
                setError(null);
              }}
              className={`border-b-2 px-4 py-2 text-xs font-medium transition ${
                activeTab === tab.type
                  ? "border-indigo-500 text-indigo-400"
                  : "border-transparent text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 border-b border-zinc-800 bg-zinc-950/60 px-5 py-3">
          <input
            type="text"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            placeholder="Optional asset label (e.g., Sunset Classroom)"
            className="min-w-[220px] flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100"
          />
          <label className="flex cursor-pointer items-center gap-2 rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-indigo-500">
            <Upload className="h-3.5 w-3.5" />
            {uploading ? "Uploading..." : `Upload ${currentTab.label}`}
            <input
              type="file"
              accept={currentTab.accept}
              disabled={uploading}
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
        </div>

        {error && (
          <div className="bg-red-950/50 px-5 py-2 text-xs text-red-300">
            {error}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-5">
          {filteredAssets.length === 0 ? (
            <p className="py-12 text-center text-xs text-zinc-500">
              No {currentTab.label.toLowerCase()} uploaded yet.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
              {filteredAssets.map((asset) => (
                <div
                  key={asset.id}
                  className="flex flex-col justify-between rounded-lg border border-zinc-800 bg-zinc-950 p-3"
                >
                  {asset.type === "BACKGROUND" || asset.type === "SPRITE" ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={asset.url}
                      alt={asset.name}
                      className="h-28 w-full rounded bg-zinc-900 object-contain"
                    />
                  ) : asset.type === "VIDEO" ? (
                    <video
                      src={asset.url}
                      muted
                      loop
                      playsInline
                      onMouseEnter={(e) => e.currentTarget.play().catch(() => null)}
                      onMouseLeave={(e) => e.currentTarget.pause()}
                      className="h-28 w-full rounded bg-zinc-900 object-cover"
                    />
                  ) : (
                    <div className="mb-2 flex flex-col items-center justify-center rounded bg-zinc-900 p-3">
                      <Music className="mb-2 h-6 w-6 text-indigo-400" />
                      <audio controls src={asset.url} className="h-8 w-full" />
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span
                      className="truncate text-xs text-zinc-300"
                      title={asset.name}
                    >
                      {asset.name}
                    </span>
                    <div className="flex items-center gap-2">
                      <label
                        title="Replace file in-place (keeps node links)"
                        className="cursor-pointer text-zinc-400 hover:text-indigo-400"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${
                            replacingId === asset.id
                              ? "animate-spin text-indigo-400"
                              : ""
                          }`}
                        />
                        <input
                          type="file"
                          accept={currentTab.accept}
                          disabled={replacingId === asset.id}
                          onChange={(e) => handleReplaceFile(asset.id, e)}
                          className="hidden"
                        />
                      </label>
                      <button
                        onClick={() => handleDelete(asset.id)}
                        className="text-zinc-500 hover:text-red-400"
                        title="Delete asset"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
