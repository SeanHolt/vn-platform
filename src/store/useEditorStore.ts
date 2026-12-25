import { create } from "zustand";
import {
  ProjectThemeSchema,
  type AssetType,
  type ProjectTheme,
  type SceneNodeData,
  type VariableDefinition,
  type VisibilityType,
} from "@/lib/schemas/vn";

export type EditorAsset = {
  id: string;
  name: string;
  type: AssetType;
  url: string;
};

export type EditorNode = {
  id: string;
  type: SceneNodeData["type"];
  order: number;
  posX: number;
  posY: number;
  data: SceneNodeData;
};

export type EditorEdge = {
  id: string;
  sourceNodeId: string;
  targetNodeId: string;
  sourceHandle: string | null;
  label: string | null;
};

function createDefaultNodeData(
  type: SceneNodeData["type"],
  firstVariableId?: string,
): SceneNodeData {
  switch (type) {
    case "DIALOGUE":
      return {
        type: "DIALOGUE",
        speaker: "",
        speakerColor: null,
        text: "",
        backgroundAssetId: null,
        isUnlockableCG: false,
        sprites: [],
        voiceAssetId: null,
        transition: "NONE",
        cameraEffect: "NONE",
      };
    case "END":
      return {
        type: "END",
        endingTitle: "Ending 1",
        endingSubtitle: "",
      };
    case "MINIGAME":
      return {
        type: "MINIGAME",
        gameType: "BLACKJACK",
        title: "Card Duel",
        opponentName: "Dealer",
        difficulty: "NORMAL",
        allowSkip: true,
        rewardVariableId: null,
        winPoints: 10,
      };
    case "CALL":
      return {
        type: "CALL",
        targetLabel: "subroutine",
      };
    case "RETURN":
      return {
        type: "RETURN",
      };
    case "CHOICE":
      return {
        type: "CHOICE",
        prompt: "What will you do?",
        choices: [
          { id: `choice-${crypto.randomUUID().slice(0, 6)}`, text: "Option 1" },
        ],
      };
    case "VARIABLE_SET":
      return {
        type: "VARIABLE_SET",
        variableId: firstVariableId || "var_placeholder",
        operation: "SET",
        value: true,
      };
    case "CONDITION":
      return {
        type: "CONDITION",
        variableId: firstVariableId || "var_placeholder",
        operator: "==",
        value: true,
      };
    case "AUDIO":
      return {
        type: "AUDIO",
        channel: "BGM",
        action: "PLAY",
        assetId: null,
        loop: true,
        volume: 0.8,
      };
    case "CUTSCENE":
      return {
        type: "CUTSCENE",
        videoAssetId: null,
        allowSkip: true,
      };
        case "IMAGEMAP":
      return {
        type: "IMAGEMAP",
        prompt: "Click an area to explore",
        backgroundAssetId: null,
        hotspots: [
          {
            id: `hs-${crypto.randomUUID().slice(0, 6)}`,
            label: "Examine Area",
            x: 35,
            y: 35,
            width: 30,
            height: 25,
          },
        ],
      };

  }
}

interface EditorState {
  projectId: string;
  title: string;
  slug: string;
  visibility: VisibilityType;
  startNodeId: string | null;
  variables: VariableDefinition[];
  assets: EditorAsset[];
  nodes: EditorNode[];
  edges: EditorEdge[];
  selectedNodeId: string | null;
  activeMode: "LINEAR" | "GRAPH";
  isDirty: boolean;
  isSaving: boolean;
  theme: ProjectTheme;

  initProject: (payload: {
    projectId: string;
    title: string;
    slug: string;
    visibility: VisibilityType;
    startNodeId: string | null;
    variables: VariableDefinition[];
    theme: ProjectTheme;
    assets: EditorAsset[];
    nodes: EditorNode[];
    edges: EditorEdge[];
  }) => void;
  setActiveMode: (mode: "LINEAR" | "GRAPH") => void;
  selectNode: (nodeId: string | null) => void;
  setStartNodeId: (nodeId: string | null) => void;
  addNode: (
    type: SceneNodeData["type"],
    position?: { x: number; y: number },
  ) => string;
  updateNodeData: (nodeId: string, data: SceneNodeData) => void;
  updateNodePosition: (nodeId: string, posX: number, posY: number) => void;
  reorderNodes: (orderedIds: string[]) => void;
  deleteNode: (nodeId: string) => void;
  addEdge: (edge: Omit<EditorEdge, "id">) => void;
  deleteEdge: (edgeId: string) => void;
  setVariables: (variables: VariableDefinition[]) => void;
  addAsset: (asset: EditorAsset) => void;
  replaceAsset: (asset: EditorAsset) => void;
  removeAsset: (assetId: string) => void;
  saveProject: () => Promise<boolean>;
  importCompiledGraph: (payload: {
    mode: "REPLACE" | "APPEND";
    startNodeId: string | null;
    variables: VariableDefinition[];
    nodes: EditorNode[];
    edges: EditorEdge[];
  }) => void;
  setTheme: (partial: Partial<ProjectTheme>) => void;
}

export const useEditorStore = create<EditorState>((set, get) => ({
  projectId: "",
  title: "",
  slug: "",
  visibility: "PRIVATE",
  startNodeId: null,
  variables: [],
  assets: [],
  nodes: [],
  edges: [],
  selectedNodeId: null,
  activeMode: "LINEAR",
  isDirty: false,
  isSaving: false,
  theme: ProjectThemeSchema.parse({}),
  setTheme: (partial) =>
    set((s) => ({
      theme: { ...s.theme, ...partial },
      isDirty: true,
    })),
  initProject: (payload) =>
    set({
      ...payload,
      selectedNodeId: payload.nodes[0]?.id ?? null,
      isDirty: false,
      isSaving: false,
    }),

  setActiveMode: (activeMode) => set({ activeMode }),
  selectNode: (selectedNodeId) => set({ selectedNodeId }),
  setStartNodeId: (startNodeId) => set({ startNodeId, isDirty: true }),

  addNode: (type, position) => {
    const state = get();
    const id = `node_${crypto.randomUUID().slice(0, 8)}`;
    const order = state.nodes.length;
    const newNode: EditorNode = {
      id,
      type,
      order,
      posX: position?.x ?? 140 + (order % 4) * 260,
      posY: position?.y ?? 120 + Math.floor(order / 4) * 180,
      data: createDefaultNodeData(type, state.variables[0]?.id),
    };
    set({
      nodes: [...state.nodes, newNode],
      startNodeId: state.startNodeId ?? id,
      selectedNodeId: id,
      isDirty: true,
    });
    return id;
  },

  updateNodeData: (nodeId, data) =>
    set((s) => ({
      nodes: s.nodes.map((n) =>
        n.id === nodeId ? { ...n, type: data.type, data } : n,
      ),
      isDirty: true,
    })),

  updateNodePosition: (nodeId, posX, posY) =>
    set((s) => ({
      nodes: s.nodes.map((n) => (n.id === nodeId ? { ...n, posX, posY } : n)),
      isDirty: true,
    })),

  reorderNodes: (orderedIds) =>
    set((s) => {
      const map = new Map(s.nodes.map((n) => [n.id, n]));
      const reordered = orderedIds
        .map((id, idx) => {
          const node = map.get(id);
          return node ? { ...node, order: idx } : null;
        })
        .filter((n): n is EditorNode => n !== null);
      return { nodes: reordered, isDirty: true };
    }),

  deleteNode: (nodeId) =>
    set((s) => {
      const remaining = s.nodes
        .filter((n) => n.id !== nodeId)
        .map((n, idx) => ({ ...n, order: idx }));
      return {
        nodes: remaining,
        edges: s.edges.filter(
          (e) => e.sourceNodeId !== nodeId && e.targetNodeId !== nodeId,
        ),
        startNodeId:
          s.startNodeId === nodeId ? (remaining[0]?.id ?? null) : s.startNodeId,
        selectedNodeId: s.selectedNodeId === nodeId ? null : s.selectedNodeId,
        isDirty: true,
      };
    }),

  addEdge: (edge) =>
    set((s) => ({
      edges: [
        ...s.edges.filter(
          (e) =>
            !(
              e.sourceNodeId === edge.sourceNodeId &&
              e.sourceHandle === edge.sourceHandle
            ),
        ),
        { ...edge, id: `edge_${crypto.randomUUID().slice(0, 8)}` },
      ],
      isDirty: true,
    })),

  deleteEdge: (edgeId) =>
    set((s) => ({
      edges: s.edges.filter((e) => e.id !== edgeId),
      isDirty: true,
    })),

  setVariables: (variables) => set({ variables, isDirty: true }),
  addAsset: (asset) => set((s) => ({ assets: [asset, ...s.assets] })),
  replaceAsset: (asset) =>
    set((s) => ({
      assets: s.assets.map((a) => (a.id === asset.id ? asset : a)),
    })),
  removeAsset: (assetId) =>
    set((s) => ({ assets: s.assets.filter((a) => a.id !== assetId) })),

  saveProject: async () => {
    const s = get();
    if (!s.projectId) return false;
    set({ isSaving: true });

    const res = await fetch(`/api/projects/${s.projectId}/graph`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        startNodeId: s.startNodeId,
        variables: s.variables,
        theme: s.theme,
        nodes: s.nodes,
        edges: s.edges,
      }),
    });

    set({ isSaving: false, isDirty: res.ok ? false : s.isDirty });
    return res.ok;
  },
  importCompiledGraph: ({ mode, startNodeId, variables, nodes, edges }) =>
    set((s) => {
      if (mode === "REPLACE") {
        return {
          startNodeId,
          variables,
          nodes,
          edges,
          selectedNodeId: startNodeId ?? nodes[0]?.id ?? null,
          isDirty: true,
        };
      }

      const baseOrder = s.nodes.length;
      const offsetY = Math.ceil(baseOrder / 5) * 220;
      const shiftedNodes = nodes.map((n, idx) => ({
        ...n,
        order: baseOrder + idx,
        posY: n.posY + offsetY,
      }));

      return {
        startNodeId: s.startNodeId ?? startNodeId,
        variables,
        nodes: [...s.nodes, ...shiftedNodes],
        edges: [...s.edges, ...edges],
        selectedNodeId: shiftedNodes[0]?.id ?? s.selectedNodeId,
        isDirty: true,
      };
    }),
}));
