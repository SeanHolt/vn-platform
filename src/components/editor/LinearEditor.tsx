"use client";

import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, PlayCircle } from "lucide-react";
import { useEditorStore, type EditorNode } from "@/store/useEditorStore";

function summarizeNode(node: EditorNode): string {
  switch (node.data.type) {
    case "DIALOGUE":
      return `${node.data.speaker || "Narrator"}: ${
        node.data.text || "(empty dialogue)"
      }`;
    case "CHOICE":
      return `Prompt: ${node.data.prompt} (${node.data.choices.length} options)`;
    case "VARIABLE_SET":
      return `${node.data.operation} ${node.data.variableId} = ${String(
        node.data.value,
      )}`;
    case "CONDITION":
      return `If ${node.data.variableId} ${node.data.operator} ${String(
        node.data.value,
      )}`;
    case "AUDIO":
      return `${node.data.channel} ${node.data.action}`;
    case "END":
      return `Ending: ${node.data.endingTitle}`;
    case "MINIGAME":
      return `Minigame (${node.data.gameType}): ${node.data.title}`;
    case "CALL":
      return `Call Subroutine (${node.data.targetLabel})`;
    case "RETURN":
      return "Return from Subroutine";
    case "CUTSCENE": return "Video Cutscene";
    case "IMAGEMAP": return `Image Map (${node.data.hotspots.length} hotspots)`;
  }
}

function SortableBlock({
  node,
  isSelected,
  isStart,
  onSelect,
}: {
  node: EditorNode;
  isSelected: boolean;
  isStart: boolean;
  onSelect: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({
      id: node.id,
    });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      onClick={onSelect}
      className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition ${
        isSelected
          ? "border-indigo-500 bg-indigo-950/30"
          : "border-zinc-800 bg-zinc-900 hover:border-zinc-700"
      }`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        className="cursor-grab text-zinc-500 hover:text-zinc-300"
        onClick={(e) => e.stopPropagation()}
      >
        <GripVertical className="h-4 w-4" />
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-400">
            {node.type}
          </span>
          {isStart && (
            <span className="flex items-center gap-1 text-[10px] text-emerald-400">
              <PlayCircle className="h-3 w-3" /> Start
            </span>
          )}
        </div>
        <p className="mt-1 truncate text-xs text-zinc-200">
          {summarizeNode(node)}
        </p>
      </div>
    </div>
  );
}
export function LinearEditor() {
  const nodes = useEditorStore((s) => s.nodes);
  const selectedNodeId = useEditorStore((s) => s.selectedNodeId);
  const startNodeId = useEditorStore((s) => s.startNodeId);
  const selectNode = useEditorStore((s) => s.selectNode);
  const reorderNodes = useEditorStore((s) => s.reorderNodes);

  const sortedNodes = [...nodes].sort((a, b) => a.order - b.order);
  const sensors = useSensors(useSensor(PointerSensor));

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = sortedNodes.findIndex((n) => n.id === active.id);
    const newIndex = sortedNodes.findIndex((n) => n.id === over.id);
    const nextOrder = arrayMove(sortedNodes, oldIndex, newIndex).map(
      (n) => n.id,
    );
    reorderNodes(nextOrder);
  }

  if (sortedNodes.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center text-xs text-zinc-500">
        Add a scene node from the top toolbar to start building your story.
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-950 p-6">
      <div className="mx-auto max-w-2xl space-y-2">
        <p className="mb-3 text-[11px] text-zinc-400">
          Drag blocks to reorder linear sequence (automatically falls through if
          no explicit graph edge is wired).
        </p>
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={sortedNodes.map((n) => n.id)}
            strategy={verticalListSortingStrategy}
          >
            {sortedNodes.map((node) => (
              <SortableBlock
                key={node.id}
                node={node}
                isSelected={node.id === selectedNodeId}
                isStart={node.id === startNodeId}
                onSelect={() => selectNode(node.id)}
              />
            ))}
          </SortableContext>
        </DndContext>
      </div>
    </div>
  );
}
