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
                Select a scene node to configure its dialogue, sprites, variables, or audio.
            </aside>
        );
    }

    const backgrounds = assets.filter((a) => a.type === "BACKGROUND");
    const sprites = assets.filter((a) => a.type === "SPRITE");
    const audioAssets = assets.filter((a) => a.type === "BGM" || a.type === "SFX");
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
                        className={`flex items-center gap-1 rounded px-2 py-1 text-[11px] ${isStart
                            ? "bg-emerald-950 text-emerald-400 border border-emerald-800"
                            : "border border-zinc-700 text-zinc-400 hover:text-zinc-200"
                            }`}
                    >
                        <PlayCircle className="h-3 w-3" /> {isStart ? "Start Node" : "Set Start"}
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
                                onChange={(e) => patch({ backgroundAssetId: e.target.value || null })}
                                className="w-full rounded border border-zinc-700 bg-zinc-950 px-2.5 py-1.5"
                            >
                                <option value="">Keep Current / None</option>
                                {backgrounds.map((bg) => (
                                    <option key={bg.id} value={bg.id}>{bg.name}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <div className="mb-1.5 flex items-center justify-between">
                                <span className="text-zinc-400">Stage Sprites</span>
                                <button
                                    type="button"
                                    disabled={sprites.length === 0}
                                    onClick={() => {
                                        if (sprites.length === 0 || node.data.type !== "DIALOGUE") return;
                                        const nextSprite: StageSprite = {
                                            id: `spr_${crypto.randomUUID().slice(0, 6)}`,
                                            assetId: sprites[0].id,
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
                                                onChange={(e) => updateSprite({ assetId: e.target.value })}
                                                className="flex-1 rounded border border-zinc-700 bg-zinc-900 px-1.5 py-1 text-[11px]"
                                            >
                                                {sprites.map((s) => (
                                                    <option key={s.id} value={s.id}>{s.name}</option>
                                                ))}
                                            </select>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    if (node.data.type !== "DIALOGUE") return;
                                                    patch({ sprites: node.data.sprites.filter((_, i) => i !== idx) });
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
                                                    updateSprite({ position: e.target.value as StageSprite["position"] })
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
                                                onChange={(e) => updateSprite({ scale: Number(e.target.value) })}
                                                className="h-1 flex-1 accent-indigo-500"
                                            />
                                            <span className="w-9 text-right font-mono text-[10px] text-zinc-300">
                                                {(sp.scale ?? 1).toFixed(2)}x
                                            </span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </>
                )}

                {node.data.type === "CHOICE" && (() => {
                    const choiceData = node.data;

                    function updateChoice(idx: number, partial: Partial<(typeof choiceData.choices)[number]>) {
                        const updated = [...choiceData.choices];
                        updated[idx] = { ...updated[idx], ...partial };
                        patch({ choices: updated });
                    }

                    return (
                        <>
                            <div>
                                <label className="mb-1 block text-zinc-400">Choice Prompt</label>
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
                                                    { id: `choice-${crypto.randomUUID().slice(0, 6)}`, text: "New Option" },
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
                                        <div key={ch.id} className="space-y-2 rounded border border-zinc-800 bg-zinc-950 p-2.5">
                                            <div className="flex items-center gap-1.5">
                                                <input
                                                    type="text"
                                                    value={ch.text}
                                                    onChange={(e) => updateChoice(idx, { text: e.target.value })}
                                                    className="flex-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-1"
                                                />
                                                {choiceData.choices.length > 1 && (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            patch({ choices: choiceData.choices.filter((_, i) => i !== idx) })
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
                                                            onChange={(e) => updateChoice(idx, { conditionVariableId: e.target.value })}
                                                            className="col-span-5 rounded border border-zinc-700 bg-zinc-900 px-1.5 py-1 text-[11px]"
                                                        >
                                                            {variables.map((v) => (
                                                                <option key={v.id} value={v.id}>{v.name}</option>
                                                            ))}
                                                        </select>

                                                        <select
                                                            value={ch.conditionOperator ?? "=="}
                                                            onChange={(e) =>
                                                                updateChoice(idx, {
                                                                    conditionOperator: e.target.value as "==" | "!=" | ">" | "<" | ">=" | "<=",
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
                                                                            : !Number.isNaN(Number(raw)) && raw.trim() !== ""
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

                {(node.data.type === "VARIABLE_SET" || node.data.type === "CONDITION") && (
                    <>
                        <div>
                            <label className="mb-1 block text-zinc-400">Target Variable</label>
                            <select
                                value={node.data.variableId}
                                onChange={(e) => patch({ variableId: e.target.value })}
                                className="w-full rounded border border-zinc-700 bg-zinc-950 px-2.5 py-1.5"
                            >
                                <option value="">Select variable...</option>
                                {variables.map((v) => (
                                    <option key={v.id} value={v.id}>{v.name} ({v.type})</option>
                                ))}
                            </select>
                        </div>

                        {node.data.type === "VARIABLE_SET" ? (
                            <div>
                                <label className="mb-1 block text-zinc-400">Operation</label>
                                <select
                                    value={node.data.operation}
                                    onChange={(e) => patch({ operation: e.target.value as "SET" | "ADD" | "SUBTRACT" | "TOGGLE" })}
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
                                    onChange={(e) => patch({ operator: e.target.value as "==" | "!=" | ">" | "<" | ">=" | "<=" })}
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
                                        raw === "true" ? true : raw === "false" ? false : !Number.isNaN(Number(raw)) && raw.trim() !== "" ? Number(raw) : raw;
                                    patch({ value: parsed });
                                }}
                                className="w-full rounded border border-zinc-700 bg-zinc-950 px-2.5 py-1.5"
                            />
                        </div>
                    </>
                )}

                {node.data.type === "AUDIO" && (() => {
                    const audioData = node.data;
                    return (
                        <>
                            <div>
                                <label className="mb-1 block text-zinc-400">Channel</label>
                                <select
                                    value={audioData.channel}
                                    onChange={(e) => patch({ channel: e.target.value as "BGM" | "SFX" })}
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
                                    onChange={(e) => patch({ action: e.target.value as "PLAY" | "STOP" })}
                                    className="w-full rounded border border-zinc-700 bg-zinc-950 px-2.5 py-1.5"
                                >
                                    <option value="PLAY">PLAY</option>
                                    <option value="STOP">STOP</option>
                                </select>
                            </div>
                            {audioData.action === "PLAY" && (
                                <>
                                    <div>
                                        <label className="mb-1 block text-zinc-400">Audio Track</label>
                                        <select
                                            value={audioData.assetId ?? ""}
                                            onChange={(e) => patch({ assetId: e.target.value || null })}
                                            className="w-full rounded border border-zinc-700 bg-zinc-950 px-2.5 py-1.5"
                                        >
                                            <option value="">Select audio asset...</option>
                                            {audioAssets
                                                .filter((a) => a.type === audioData.channel)
                                                .map((a) => (
                                                    <option key={a.id} value={a.id}>{a.name}</option>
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
            </div>
        </aside>
    );
}
