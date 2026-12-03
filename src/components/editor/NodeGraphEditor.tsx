import { useMemo } from "react";
import {
    ReactFlow,
    Background,
    Controls,
    Handle,
    Position,
    type Node,
    type NodeProps,
    type Connection,
    type OnNodesChange,
    type OnEdgesChange,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useEditorStore, type EditorNode } from "@/store/useEditorStore";

type VNFlowNodeData = {
    editorNode: EditorNode;
    isStart: boolean;
};

type VNFlowNode = Node<VNFlowNodeData, "vnNode">;

function VNCustomNode({ data, selected }: NodeProps) {
    const { editorNode, isStart } = data as unknown as VNFlowNodeData;
    const nodeData = editorNode.data;

    return (
        <div
            className={`min-w-[200px] max-w-[240px] rounded-lg border bg-zinc-900 p-3 text-xs text-zinc-100 shadow-lg ${selected ? "border-indigo-500 ring-1 ring-indigo-500" : "border-zinc-700"
                }`}
        >
            <Handle type="target" position={Position.Left} className="!bg-indigo-400" />

            <div className="flex items-center justify-between gap-2 border-b border-zinc-800 pb-1.5">
                <span className="font-mono text-[10px] font-semibold text-indigo-400">
                    {editorNode.type}
                </span>
                {isStart && (
                    <span className="rounded bg-emerald-950 px-1.5 py-0.5 text-[9px] text-emerald-400">
                        START
                    </span>
                )}
            </div>

            <div className="mt-2 line-clamp-2 text-[11px] text-zinc-300">
                {nodeData.type === "DIALOGUE" && `${nodeData.speaker || "Narrator"}: ${nodeData.text || "..."}`}
                {nodeData.type === "CHOICE" && nodeData.prompt}
                {nodeData.type === "VARIABLE_SET" && `${nodeData.operation} ${nodeData.variableId}`}
                {nodeData.type === "CONDITION" && `If ${nodeData.variableId} ${nodeData.operator} ${String(nodeData.value)}`}
                {nodeData.type === "AUDIO" && `${nodeData.channel}: ${nodeData.action}`}
            </div>

            {nodeData.type === "CHOICE" ? (
                <div className="mt-2 space-y-1.5 border-t border-zinc-800 pt-2">
                    {nodeData.choices.map((ch) => (
                        <div key={ch.id} className="relative flex items-center justify-end pr-2 text-[10px] text-zinc-400">
                            <span className="truncate">{ch.text}</span>
                            <Handle
                                type="source"
                                position={Position.Right}
                                id={ch.id}
                                className="!-right-3 !bg-amber-400"
                            />
                        </div>
                    ))}
                </div>
            ) : nodeData.type === "CONDITION" ? (
                <div className="mt-2 space-y-1.5 border-t border-zinc-800 pt-2">
                    <div className="relative flex justify-end pr-2 text-[10px] text-emerald-400">
                        <span>True</span>
                        <Handle type="source" position={Position.Right} id="true" className="!-right-3 !bg-emerald-400" />
                    </div>
                    <div className="relative flex justify-end pr-2 text-[10px] text-rose-400">
                        <span>False</span>
                        <Handle type="source" position={Position.Right} id="false" className="!-right-3 !bg-rose-400" />
                    </div>
                </div>
            ) : (
                <Handle type="source" position={Position.Right} id="default" className="!bg-indigo-400" />
            )}
        </div>
    );
}

const nodeTypes = { vnNode: VNCustomNode };
export function NodeGraphEditor() {
    const nodes = useEditorStore((s) => s.nodes);
    const edges = useEditorStore((s) => s.edges);
    const selectedNodeId = useEditorStore((s) => s.selectedNodeId);
    const startNodeId = useEditorStore((s) => s.startNodeId);
    const selectNode = useEditorStore((s) => s.selectNode);
    const updateNodePosition = useEditorStore((s) => s.updateNodePosition);
    const addEdge = useEditorStore((s) => s.addEdge);
    const deleteEdge = useEditorStore((s) => s.deleteEdge);

    const flowNodes: VNFlowNode[] = useMemo(
        () =>
            nodes.map((n) => ({
                id: n.id,
                type: "vnNode",
                position: { x: n.posX, y: n.posY },
                selected: n.id === selectedNodeId,
                data: { editorNode: n, isStart: n.id === startNodeId },
            })),
        [nodes, selectedNodeId, startNodeId]
    );

    const flowEdges = useMemo(
        () =>
            edges.map((e) => ({
                id: e.id,
                source: e.sourceNodeId,
                target: e.targetNodeId,
                sourceHandle: e.sourceHandle ?? "default",
                animated: true,
                style: { stroke: "#6366f1" },
            })),
        [edges]
    );

    const handleNodesChange: OnNodesChange<VNFlowNode> = (changes) => {
        for (const ch of changes) {
            if (ch.type === "position" && ch.position) {
                updateNodePosition(ch.id, ch.position.x, ch.position.y);
            }
            if (ch.type === "select" && ch.selected) {
                selectNode(ch.id);
            }
        }
    };

    const handleEdgesChange: OnEdgesChange = (changes) => {
        for (const ch of changes) {
            if (ch.type === "remove") {
                deleteEdge(ch.id);
            }
        }
    };

    function handleConnect(conn: Connection) {
        if (!conn.source || !conn.target) return;
        addEdge({
            sourceNodeId: conn.source,
            targetNodeId: conn.target,
            sourceHandle: conn.sourceHandle ?? "default",
            label: null,
        });
    }

    return (
        <div className="flex-1 bg-zinc-950 text-zinc-100">
            <ReactFlow
                nodes={flowNodes}
                edges={flowEdges}
                nodeTypes={nodeTypes}
                onNodesChange={handleNodesChange}
                onEdgesChange={handleEdgesChange}
                onConnect={handleConnect}
                onNodeClick={(_e, node) => selectNode(node.id)}
                fitView
            >
                <Background color="#27272a" gap={18} />
                <Controls />
            </ReactFlow>
        </div>
    );
}
