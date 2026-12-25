"use client";

import { Palette, X } from "lucide-react";
import { useEditorStore } from "@/store/useEditorStore";

export function ThemeModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const theme = useEditorStore((s) => s.theme);
  const setTheme = useEditorStore((s) => s.setTheme);
  const assets = useEditorStore((s) => s.assets);
  const variables = useEditorStore((s) => s.variables);

  if (!isOpen) return null;

  const backgrounds = assets.filter((a) => a.type === "BACKGROUND");
  const bgms = assets.filter((a) => a.type === "BGM");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="flex max-h-[85vh] w-full max-w-xl flex-col rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Palette className="h-4 w-4 text-indigo-400" />
            <h2 className="text-sm font-semibold">
              Title Screen & Player Theme
            </h2>
          </div>
          <button
            onClick={onClose}
            className="text-zinc-400 hover:text-zinc-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
          <label className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950 p-3 font-medium text-zinc-200">
            <input
              type="checkbox"
              checked={theme.showTitleScreen}
              onChange={(e) => setTheme({ showTitleScreen: e.target.checked })}
            />
            Show Title Screen before starting story
          </label>

          {theme.showTitleScreen && (
            <div className="space-y-3 rounded-lg border border-zinc-800 bg-zinc-950/60 p-3.5">
              <div>
                <label className="mb-1 block text-zinc-400">
                  Title Tagline / Subtitle
                </label>
                <input
                  type="text"
                  value={theme.subtitle}
                  onChange={(e) => setTheme({ subtitle: e.target.value })}
                  placeholder="Episode 1: Beneath the Silver Sky"
                  className="w-full rounded border border-zinc-700 bg-zinc-950 px-2.5 py-1.5"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-zinc-400">
                    Title Background
                  </label>
                  <select
                    value={theme.titleBgAssetId ?? ""}
                    onChange={(e) =>
                      setTheme({ titleBgAssetId: e.target.value || null })
                    }
                    className="w-full rounded border border-zinc-700 bg-zinc-950 px-2 py-1.5"
                  >
                    <option value="">Default Dark Backdrop</option>
                    {backgrounds.map((bg) => (
                      <option key={bg.id} value={bg.id}>
                        {bg.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-zinc-400">
                    Title Screen BGM
                  </label>
                  <select
                    value={theme.titleBgmAssetId ?? ""}
                    onChange={(e) =>
                      setTheme({ titleBgmAssetId: e.target.value || null })
                    }
                    className="w-full rounded border border-zinc-700 bg-zinc-950 px-2 py-1.5"
                  >
                    <option value="">None</option>
                    {bgms.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          <div className="space-y-3 rounded-lg border border-zinc-800 bg-zinc-950/60 p-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-zinc-400">Accent Color</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={theme.accentColor}
                    onChange={(e) => setTheme({ accentColor: e.target.value })}
                    className="h-8 w-10 cursor-pointer rounded border border-zinc-700 bg-zinc-950"
                  />
                  <span className="font-mono text-[11px] text-zinc-300">
                    {theme.accentColor}
                  </span>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-zinc-400">
                  Dialogue Font
                </label>
                <select
                  value={theme.fontFamily}
                  onChange={(e) =>
                    setTheme({
                      fontFamily: e.target.value as "SANS" | "SERIF" | "MONO",
                    })
                  }
                  className="w-full rounded border border-zinc-700 bg-zinc-950 px-2 py-1.5"
                >
                  <option value="SANS">Modern Sans-Serif</option>
                  <option value="SERIF">Classic Novel Serif</option>
                  <option value="MONO">Typewriter Monospace</option>
                </select>
              </div>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-zinc-400">
                <span>Dialogue Box Opacity</span>
                <span className="font-mono text-zinc-300">
                  {Math.round(theme.textboxOpacity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.4}
                max={1}
                step={0.05}
                value={theme.textboxOpacity}
                onChange={(e) =>
                  setTheme({ textboxOpacity: Number(e.target.value) })
                }
                className="h-1.5 w-full accent-indigo-500"
              />
            </div>
            {variables.length > 0 && (
              <div className="border-t border-zinc-800 pt-2.5">
                <label className="mb-1.5 block text-zinc-400">
                  Persistent Player HUD Variables
                </label>
                <div className="flex flex-wrap gap-2">
                  {variables.map((v) => {
                    const checked = (theme.hudVariableIds ?? []).includes(v.id);
                    return (
                      <label
                        key={v.id}
                        className="flex items-center gap-1.5 rounded border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-[11px]"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const prev = theme.hudVariableIds ?? [];
                            setTheme({
                              hudVariableIds: e.target.checked
                                ? [...prev, v.id]
                                : prev.filter((id) => id !== v.id),
                            });
                          }}
                        />
                        <span className="font-mono text-indigo-300">
                          {v.name}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
