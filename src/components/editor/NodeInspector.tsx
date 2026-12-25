"use client";

import { Plus, Trash2, PlayCircle } from "lucide-react";
import { useEditorStore } from "@/store/useEditorStore";
import { StagePreview } from "./StagePreview";
import type { SceneNodeData, StageSprite } from "@/lib/schemas/vn";

export function NodeInspector() {
  const nodes = useEditorStore((s) => s.nodes);
  const selectedNodeId = useEditorStore((s) => s.selectedNodeId);
  const startNodeId = useEditorStore((s) => s.startNodeId);
  const assets = useEditorStore((s) => s.assets);
  const variables = useEditorStore((s) => s.variables);
  const updateNodeData = useEditorStore((s) => s.updateNodeData);
  const setStartNodeId = useEditorStore((s) => s.setStartNodeId);
  const deleteNode = useEditorStore((s) => s.deleteNode);

  const node = nodes.find((n) => n.id === selectedNodeId);
  if (!node) {
    return (
      <aside className="flex h-full w-80 flex-col items-center justify-center border-l border-zinc-800 bg-zinc-900 p-6 text-center text-xs text-zinc-500">
        Select a scene node to configure its dialogue, sprites, variables, or
        audio.
      </aside>
    );
  }

  const sprites = assets.filter((a) => a.type === "SPRITE");
  const audioAssets = assets.filter(
    (a) => a.type === "BGM" || a.type === "SFX",
  );
  const backgrounds = assets.filter(
    (a) => a.type === "BACKGROUND" || a.type === "VIDEO",
  );
  const isStart = startNodeId === node.id;

  function patch(partial: Partial<SceneNodeData>) {
    updateNodeData(node!.id, { ...node!.data, ...partial } as SceneNodeData);
  }

  return (
    <aside className="flex h-full w-80 flex-col border-l border-zinc-800 bg-zinc-900 text-xs text-zinc-200">
      <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
        <span className="font-mono text-[11px] font-semibold text-indigo-400">
          {node.type}
        </span>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setStartNodeId(node.id)}
            className={`flex items-center gap-1 rounded px-2 py-1 text-[11px] ${
              isStart
                ? "bg-emerald-950 text-emerald-400 border border-emerald-800"
                : "border border-zinc-700 text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <PlayCircle className="h-3 w-3" />{" "}
            {isStart ? "Start Node" : "Set Start"}
          </button>
          <button
            onClick={() => deleteNode(node.id)}
            className="text-zinc-500 hover:text-red-400"
            title="Delete node"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
      <StagePreview />
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {node.data.type === "DIALOGUE" && (
          <>
            <div>
              <label className="mb-1 block text-zinc-400">Speaker Name</label>
              <input
                type="text"
                value={node.data.speaker}
                onChange={(e) => patch({ speaker: e.target.value })}
                placeholder="Narrator or Character"
                className="w-full rounded border border-zinc-700 bg-zinc-950 px-2.5 py-1.5"
              />
            </div>

            <div>
              <label className="mb-1 block text-zinc-400">Dialogue Text</label>
              <textarea
                rows={4}
                value={node.data.text}
                onChange={(e) => patch({ text: e.target.value })}
                placeholder="Enter dialogue..."
                className="w-full rounded border border-zinc-700 bg-zinc-950 px-2.5 py-1.5"
              />
            </div>

            <div>
              <label className="mb-1 block text-zinc-400">Background</label>
              <select
                value={node.data.backgroundAssetId ?? ""}
                onChange={(e) =>
                  patch({ backgroundAssetId: e.target.value || null })
                }
                className="w-full rounded border border-zinc-700 bg-zinc-950 px-2.5 py-1.5"
              >
                <option value="">Keep Current / None</option>
                {backgrounds.map((bg) => (
                  <option key={bg.id} value={bg.id}>
                    {bg.name}
                  </option>
                ))}
              </select>
            </div>
            {node.data.backgroundAssetId && (
              <label className="flex items-center gap-2 rounded border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-[11px] text-amber-300">
                <input
                  type="checkbox"
                  checked={node.data.isUnlockableCG ?? false}
                  onChange={(e) => patch({ isUnlockableCG: e.target.checked })}
                />
                Unlock background as Gallery CG when viewed
              </label>
            )}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-zinc-400">
                  Scene Transition
                </label>
                <select
                  value={node.data.transition ?? "NONE"}
                  onChange={(e) =>
                    patch({
                      transition: e.target.value as
                        | "NONE"
                        | "FADE"
                        | "DISSOLVE"
                        | "SLIDE_LEFT"
                        | "SLIDE_RIGHT",
                    })
                  }
                  className="w-full rounded border border-zinc-700 bg-zinc-950 px-2 py-1.5"
                >
                  <option value="NONE">None</option>
                  <option value="FADE">Fade</option>
                  <option value="DISSOLVE">Dissolve</option>
                  <option value="SLIDE_LEFT">Slide Left</option>
                  <option value="SLIDE_RIGHT">Slide Right</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-zinc-400">
                  Camera Effect
                </label>
                <select
                  value={node.data.cameraEffect ?? "NONE"}
                  onChange={(e) =>
                    patch({
                      cameraEffect: e.target.value as
                        | "NONE"
                        | "SHAKE"
                        | "FLASH",
                    })
                  }
                  className="w-full rounded border border-zinc-700 bg-zinc-950 px-2 py-1.5"
                >
                  <option value="NONE">None</option>
                  <option value="SHAKE">Screen Shake</option>
                  <option value="FLASH">White Flash</option>
                </select>
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-zinc-400">Stage Sprites</span>
                <button
                  type="button"
                  disabled={sprites.length === 0}
                  onClick={() => {
                    if (sprites.length === 0 || node.data.type !== "DIALOGUE")
                      return;
                    const nextSprite: StageSprite = {
                      id: `spr_${crypto.randomUUID().slice(0, 6)}`,
                      assetId: sprites[0].id,
                      layerAssetIds: [],
                      name: "",
                      position: "CENTER",
                      scale: 1,
                    };
                    patch({ sprites: [...node.data.sprites, nextSprite] });
                  }}
                  className="flex items-center gap-1 text-[11px] text-indigo-400 hover:underline disabled:opacity-40"
                >
                  <Plus className="h-3 w-3" /> Add Sprite
                </button>
              </div>

              {node.data.sprites.map((sp, idx) => {
                const updateSprite = (partial: Partial<StageSprite>) => {
                  if (node.data.type !== "DIALOGUE") return;
                  const updated = [...node.data.sprites];
                  updated[idx] = { ...sp, ...partial };
                  patch({ sprites: updated });
                };

                return (
                  <div
                    key={sp.id}
                    className="mb-2 space-y-2 rounded border border-zinc-800 bg-zinc-950 p-2.5"
                  >
                    <div className="flex items-center gap-1.5">
                      <select
                        value={sp.assetId}
                        onChange={(e) =>
                          updateSprite({ assetId: e.target.value })
                        }
                        className="flex-1 rounded border border-zinc-700 bg-zinc-900 px-1.5 py-1 text-[11px]"
                      >
                        {sprites.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          if (node.data.type !== "DIALOGUE") return;
                          patch({
                            sprites: node.data.sprites.filter(
                              (_, i) => i !== idx,
                            ),
                          });
                        }}
                        className="text-zinc-500 hover:text-red-400"
                        title="Remove sprite"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        type="text"
                        value={sp.name ?? ""}
                        onChange={(e) => updateSprite({ name: e.target.value })}
                        placeholder="Character label (optional)"
                        className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-[11px]"
                      />
                      <select
                        value={sp.position}
                        onChange={(e) =>
                          updateSprite({
                            position: e.target.value as StageSprite["position"],
                          })
                        }
                        className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-1 text-[11px]"
                      >
                        <option value="LEFT">Left</option>
                        <option value="CENTER">Center</option>
                        <option value="RIGHT">Right</option>
                      </select>
                    </div>

                    <div className="flex items-center gap-2 pt-0.5">
                      <span className="text-[10px] text-zinc-400">Scale</span>
                      <input
                        type="range"
                        min={0.5}
                        max={1.5}
                        step={0.05}
                        value={sp.scale ?? 1}
                        onChange={(e) =>
                          updateSprite({ scale: Number(e.target.value) })
                        }
                        className="h-1 flex-1 accent-indigo-500"
                      />
                      <span className="w-9 text-right font-mono text-[10px] text-zinc-300">
                        {(sp.scale ?? 1).toFixed(2)}x
                      </span>
                    </div>

                    <div className="space-y-1.5 border-t border-zinc-800/80 pt-1.5">
                      <div className="flex items-center justify-between text-[10px] text-zinc-400">
                        <span>Overlay Layers (Outfit / Expression)</span>
                        {sprites.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              updateSprite({
                                layerAssetIds: [
                                  ...(sp.layerAssetIds ?? []),
                                  sprites[0].id,
                                ],
                              })
                            }
                            className="text-indigo-400 hover:underline"
                          >
                            + Add Layer
                          </button>
                        )}
                      </div>
                      {(sp.layerAssetIds ?? []).map((layerId, lIdx) => (
                        <div
                          key={`${sp.id}-layer-${lIdx}`}
                          className="flex items-center gap-1"
                        >
                          <select
                            value={layerId}
                            onChange={(e) => {
                              const nextLayers = [...(sp.layerAssetIds ?? [])];
                              nextLayers[lIdx] = e.target.value;
                              updateSprite({ layerAssetIds: nextLayers });
                            }}
                            className="flex-1 rounded border border-zinc-700 bg-zinc-900 px-1.5 py-1 text-[11px]"
                          >
                            {sprites.map((s) => (
                              <option key={s.id} value={s.id}>
                                L{lIdx + 1}: {s.name}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() =>
                              updateSprite({
                                layerAssetIds: (sp.layerAssetIds ?? []).filter(
                                  (_, i) => i !== lIdx,
                                ),
                              })
                            }
                            className="px-1 text-[11px] text-zinc-500 hover:text-rose-400"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {node.data.type === "CHOICE" &&
          (() => {
            const choiceData = node.data;

            function updateChoice(
              idx: number,
              partial: Partial<(typeof choiceData.choices)[number]>,
            ) {
              const updated = [...choiceData.choices];
              updated[idx] = { ...updated[idx], ...partial };
              patch({ choices: updated });
            }

            return (
              <>
                <div>
                  <label className="mb-1 block text-zinc-400">
                    Choice Prompt
                  </label>
                  <input
                    type="text"
                    value={choiceData.prompt}
                    onChange={(e) => patch({ prompt: e.target.value })}
                    className="w-full rounded border border-zinc-700 bg-zinc-950 px-2.5 py-1.5"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-400">Branch Options</span>
                    <button
                      type="button"
                      onClick={() =>
                        patch({
                          choices: [
                            ...choiceData.choices,
                            {
                              id: `choice-${crypto.randomUUID().slice(0, 6)}`,
                              text: "New Option",
                            },
                          ],
                        })
                      }
                      className="flex items-center gap-1 text-[11px] text-indigo-400 hover:underline"
                    >
                      <Plus className="h-3 w-3" /> Add Option
                    </button>
                  </div>

                  {choiceData.choices.map((ch, idx) => {
                    const hasCondition = Boolean(ch.conditionVariableId);
                    return (
                      <div
                        key={ch.id}
                        className="space-y-2 rounded border border-zinc-800 bg-zinc-950 p-2.5"
                      >
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={ch.text}
                            onChange={(e) =>
                              updateChoice(idx, { text: e.target.value })
                            }
                            className="flex-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-1"
                          />
                          {choiceData.choices.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                patch({
                                  choices: choiceData.choices.filter(
                                    (_, i) => i !== idx,
                                  ),
                                })
                              }
                              className="text-zinc-500 hover:text-red-400"
                              title="Remove option"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                        <div className="border-t border-zinc-800/80 pt-1.5">
                          <label className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                            <input
                              type="checkbox"
                              checked={hasCondition}
                              disabled={variables.length === 0}
                              onChange={(e) => {
                                if (e.target.checked && variables[0]) {
                                  updateChoice(idx, {
                                    conditionVariableId: variables[0].id,
                                    conditionOperator: "==",
                                    conditionValue: variables[0].defaultValue,
                                  });
                                } else {
                                  updateChoice(idx, {
                                    conditionVariableId: undefined,
                                    conditionOperator: undefined,
                                    conditionValue: undefined,
                                  });
                                }
                              }}
                            />
                            Require variable condition
                          </label>

                          {variables.length === 0 && (
                            <p className="mt-1 text-[10px] text-zinc-500">
                              Define variables in the top bar to gate choices.
                            </p>
                          )}

                          {hasCondition && (
                            <div className="mt-2 grid grid-cols-12 gap-1.5">
                              <select
                                value={ch.conditionVariableId ?? ""}
                                onChange={(e) =>
                                  updateChoice(idx, {
                                    conditionVariableId: e.target.value,
                                  })
                                }
                                className="col-span-5 rounded border border-zinc-700 bg-zinc-900 px-1.5 py-1 text-[11px]"
                              >
                                {variables.map((v) => (
                                  <option key={v.id} value={v.id}>
                                    {v.name}
                                  </option>
                                ))}
                              </select>

                              <select
                                value={ch.conditionOperator ?? "=="}
                                onChange={(e) =>
                                  updateChoice(idx, {
                                    conditionOperator: e.target.value as
                                      | "=="
                                      | "!="
                                      | ">"
                                      | "<"
                                      | ">="
                                      | "<=",
                                  })
                                }
                                className="col-span-3 rounded border border-zinc-700 bg-zinc-900 px-1 py-1 text-[11px]"
                              >
                                <option value="==">==</option>
                                <option value="!=">!=</option>
                                <option value=">">&gt;</option>
                                <option value="<">&lt;</option>
                                <option value=">=">&gt;=</option>
                                <option value="<=">&lt;=</option>
                              </select>

                              <input
                                type="text"
                                value={String(ch.conditionValue ?? "")}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  const parsed =
                                    raw === "true"
                                      ? true
                                      : raw === "false"
                                        ? false
                                        : !Number.isNaN(Number(raw)) &&
                                            raw.trim() !== ""
                                          ? Number(raw)
                                          : raw;
                                  updateChoice(idx, { conditionValue: parsed });
                                }}
                                placeholder="value"
                                className="col-span-4 rounded border border-zinc-700 bg-zinc-900 px-1.5 py-1 text-[11px]"
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            );
          })()}

        {(node.data.type === "VARIABLE_SET" ||
          node.data.type === "CONDITION") && (
          <>
            <div>
              <label className="mb-1 block text-zinc-400">
                Target Variable
              </label>
              <select
                value={node.data.variableId}
                onChange={(e) => patch({ variableId: e.target.value })}
                className="w-full rounded border border-zinc-700 bg-zinc-950 px-2.5 py-1.5"
              >
                <option value="">Select variable...</option>
                {variables.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.type})
                  </option>
                ))}
              </select>
            </div>

            {node.data.type === "VARIABLE_SET" ? (
              <div>
                <label className="mb-1 block text-zinc-400">Operation</label>
                <select
                  value={node.data.operation}
                  onChange={(e) =>
                    patch({
                      operation: e.target.value as
                        | "SET"
                        | "ADD"
                        | "SUBTRACT"
                        | "TOGGLE",
                    })
                  }
                  className="w-full rounded border border-zinc-700 bg-zinc-950 px-2.5 py-1.5"
                >
                  <option value="SET">SET</option>
                  <option value="ADD">ADD</option>
                  <option value="SUBTRACT">SUBTRACT</option>
                  <option value="TOGGLE">TOGGLE (Boolean)</option>
                </select>
              </div>
            ) : (
              <div>
                <label className="mb-1 block text-zinc-400">Operator</label>
                <select
                  value={node.data.operator}
                  onChange={(e) =>
                    patch({
                      operator: e.target.value as
                        | "=="
                        | "!="
                        | ">"
                        | "<"
                        | ">="
                        | "<=",
                    })
                  }
                  className="w-full rounded border border-zinc-700 bg-zinc-950 px-2.5 py-1.5"
                >
                  <option value="==">== (Equals)</option>
                  <option value="!=">!= (Not Equals)</option>
                  <option value=">">&gt; (Greater Than)</option>
                  <option value="<">&lt; (Less Than)</option>
                  <option value=">=">&gt;=</option>
                  <option value="<=">&lt;=</option>
                </select>
              </div>
            )}

            <div>
              <label className="mb-1 block text-zinc-400">Value</label>
              <input
                type="text"
                value={String(node.data.value)}
                onChange={(e) => {
                  const raw = e.target.value;
                  const parsed =
                    raw === "true"
                      ? true
                      : raw === "false"
                        ? false
                        : !Number.isNaN(Number(raw)) && raw.trim() !== ""
                          ? Number(raw)
                          : raw;
                  patch({ value: parsed });
                }}
                className="w-full rounded border border-zinc-700 bg-zinc-950 px-2.5 py-1.5"
              />
            </div>
          </>
        )}

        {node.data.type === "AUDIO" &&
          (() => {
            const audioData = node.data;
            return (
              <>
                <div>
                  <label className="mb-1 block text-zinc-400">Channel</label>
                  <select
                    value={audioData.channel}
                    onChange={(e) =>
                      patch({ channel: e.target.value as "BGM" | "SFX" })
                    }
                    className="w-full rounded border border-zinc-700 bg-zinc-950 px-2.5 py-1.5"
                  >
                    <option value="BGM">BGM (Background Music)</option>
                    <option value="SFX">SFX (Sound Effect)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-zinc-400">Action</label>
                  <select
                    value={audioData.action}
                    onChange={(e) =>
                      patch({ action: e.target.value as "PLAY" | "STOP" })
                    }
                    className="w-full rounded border border-zinc-700 bg-zinc-950 px-2.5 py-1.5"
                  >
                    <option value="PLAY">PLAY</option>
                    <option value="STOP">STOP</option>
                  </select>
                </div>
                {audioData.action === "PLAY" && (
                  <>
                    <div>
                      <label className="mb-1 block text-zinc-400">
                        Audio Track
                      </label>
                      <select
                        value={audioData.assetId ?? ""}
                        onChange={(e) =>
                          patch({ assetId: e.target.value || null })
                        }
                        className="w-full rounded border border-zinc-700 bg-zinc-950 px-2.5 py-1.5"
                      >
                        <option value="">Select audio asset...</option>
                        {audioAssets
                          .filter((a) => a.type === audioData.channel)
                          .map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.name}
                            </option>
                          ))}
                      </select>
                    </div>
                    <label className="flex items-center gap-2 text-zinc-300">
                      <input
                        type="checkbox"
                        checked={audioData.loop}
                        onChange={(e) => patch({ loop: e.target.checked })}
                      />
                      Loop audio
                    </label>
                  </>
                )}
              </>
            );
          })()}
        {node.data.type === "END" && (
          <>
            <div>
              <label className="mb-1 block text-zinc-400">Ending Title</label>
              <input
                type="text"
                value={node.data.endingTitle}
                onChange={(e) => patch({ endingTitle: e.target.value })}
                placeholder="Ending 1: The Silver Comet"
                className="w-full rounded border border-zinc-700 bg-zinc-950 px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="mb-1 block text-zinc-400">
                Ending Subtitle / Epilogue Note
              </label>
              <textarea
                rows={3}
                value={node.data.endingSubtitle}
                onChange={(e) => patch({ endingSubtitle: e.target.value })}
                placeholder="Optional summary shown when unlocked..."
                className="w-full rounded border border-zinc-700 bg-zinc-950 px-2.5 py-1.5"
              />
            </div>
          </>
        )}

        {node.data.type === "MINIGAME" &&
          (() => {
            const mg = node.data;
            const numericVars = variables.filter((v) => v.type === "NUMBER");
            return (
              <>
                <div>
                  <label className="mb-1 block text-zinc-400">
                    Minigame Type
                  </label>
                  <select
                    value={mg.gameType}
                    onChange={(e) =>
                      patch({
                        gameType: e.target.value as
                          | "BLACKJACK"
                          | "MEMORY_MATCH"
                          | "TIMING_BAR",
                      })
                    }
                    className="w-full rounded border border-zinc-700 bg-zinc-950 px-2.5 py-1.5"
                  >
                    <option value="BLACKJACK">Blackjack / 21 Card Duel</option>
                    <option value="MEMORY_MATCH">Memory Card Match</option>
                    <option value="TIMING_BAR">Timing Lockpick Bar</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-zinc-400">
                    Challenge Title
                  </label>
                  <input
                    type="text"
                    value={mg.title}
                    onChange={(e) => patch({ title: e.target.value })}
                    className="w-full rounded border border-zinc-700 bg-zinc-950 px-2.5 py-1.5"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-zinc-400">
                      Opponent / Label
                    </label>
                    <input
                      type="text"
                      value={mg.opponentName}
                      onChange={(e) => patch({ opponentName: e.target.value })}
                      className="w-full rounded border border-zinc-700 bg-zinc-950 px-2 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-zinc-400">
                      Difficulty
                    </label>
                    <select
                      value={mg.difficulty}
                      onChange={(e) =>
                        patch({
                          difficulty: e.target.value as
                            | "EASY"
                            | "NORMAL"
                            | "HARD",
                        })
                      }
                      className="w-full rounded border border-zinc-700 bg-zinc-950 px-2 py-1.5"
                    >
                      <option value="EASY">Easy</option>
                      <option value="NORMAL">Normal</option>
                      <option value="HARD">Hard</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2 rounded border border-zinc-800 bg-zinc-950 p-2.5">
                  <label className="block text-[11px] text-zinc-400">
                    Win Reward Variable (optional Number)
                  </label>
                  <div className="grid grid-cols-12 gap-1.5">
                    <select
                      value={mg.rewardVariableId ?? ""}
                      onChange={(e) =>
                        patch({ rewardVariableId: e.target.value || null })
                      }
                      className="col-span-8 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-[11px]"
                    >
                      <option value="">None</option>
                      {numericVars.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      value={mg.winPoints}
                      onChange={(e) =>
                        patch({ winPoints: Number(e.target.value) || 0 })
                      }
                      title="Points added on Win"
                      className="col-span-4 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-[11px]"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 text-[11px] text-zinc-300">
                  <input
                    type="checkbox"
                    checked={mg.allowSkip}
                    onChange={(e) => patch({ allowSkip: e.target.checked })}
                  />
                  Allow story-mode skip (counts as Win)
                </label>
              </>
            );
          })()}
        {node.data.type === "CUTSCENE" &&
          (() => {
            const videos = assets.filter((a) => a.type === "VIDEO");
            return (
              <>
                <div>
                  <label className="mb-1 block text-zinc-400">
                    Cutscene Video (.webm / .mp4)
                  </label>
                  <select
                    value={node.data.videoAssetId ?? ""}
                    onChange={(e) =>
                      patch({ videoAssetId: e.target.value || null })
                    }
                    className="w-full rounded border border-zinc-700 bg-zinc-950 px-2.5 py-1.5"
                  >
                    <option value="">Select video asset...</option>
                    {videos.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                </div>
                <label className="flex items-center gap-2 text-[11px] text-zinc-300">
                  <input
                    type="checkbox"
                    checked={node.data.allowSkip}
                    onChange={(e) => patch({ allowSkip: e.target.checked })}
                  />
                  Allow player to skip cutscene
                </label>
              </>
            );
          })()}
                {node.data.type === "IMAGEMAP" &&
          (() => {
            const im = node.data;
            function updateHotspot(
              hIdx: number,
              partial: Partial<(typeof im.hotspots)[number]>
            ) {
              const updated = [...im.hotspots];
              updated[hIdx] = { ...updated[hIdx], ...partial };
              patch({ hotspots: updated });
            }
            return (
              <>
                <div>
                  <label className="mb-1 block text-zinc-400">Exploration Prompt</label>
                  <input
                    type="text"
                    value={im.prompt}
                    onChange={(e) => patch({ prompt: e.target.value })}
                    className="w-full rounded border border-zinc-700 bg-zinc-950 px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-zinc-400">Map Background</label>
                  <select
                    value={im.backgroundAssetId ?? ""}
                    onChange={(e) =>
                      patch({ backgroundAssetId: e.target.value || null })
                    }
                    className="w-full rounded border border-zinc-700 bg-zinc-950 px-2.5 py-1.5"
                  >
                    <option value="">Select background...</option>
                    {backgrounds.map((bg) => (
                      <option key={bg.id} value={bg.id}>
                        {bg.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-400">Clickable Hotspots (%)</span>
                    <button
                      type="button"
                      onClick={() =>
                        patch({
                          hotspots: [
                            ...im.hotspots,
                            {
                              id: `hs-${crypto.randomUUID().slice(0, 6)}`,
                              label: "New Hotspot",
                              x: 25,
                              y: 25,
                              width: 20,
                              height: 20,
                            },
                          ],
                        })
                      }
                      className="flex items-center gap-1 text-[11px] text-amber-400 hover:underline"
                    >
                      <Plus className="h-3 w-3" /> Add Hotspot
                    </button>
                  </div>
                  {im.hotspots.map((hs, hIdx) => (
                    <div
                      key={hs.id}
                      className="space-y-1.5 rounded border border-zinc-800 bg-zinc-950 p-2"
                    >
                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          value={hs.label}
                          onChange={(e) =>
                            updateHotspot(hIdx, { label: e.target.value })
                          }
                          className="flex-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-[11px]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            patch({
                              hotspots: im.hotspots.filter((_, i) => i !== hIdx),
                            })
                          }
                          className="text-zinc-500 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-4 gap-1 text-[10px]">
                        {(["x", "y", "width", "height"] as const).map((axis) => (
                          <label key={axis} className="block text-zinc-500">
                            {axis.toUpperCase()}%
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={hs[axis]}
                              onChange={(e) =>
                                updateHotspot(hIdx, {
                                  [axis]: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                                })
                              }
                              className="mt-0.5 w-full rounded border border-zinc-700 bg-zinc-900 px-1 py-0.5 text-zinc-200"
                            />
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            );
          })()}

      </div>
    </aside>
  );
}
