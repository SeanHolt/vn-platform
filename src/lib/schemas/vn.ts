import { z } from 'zod'

export const VisibilityEnum = z.enum([
  'PUBLIC',
  'UNLISTED',
  'AUTH_REQUIRED',
  'PRIVATE'
])

export const AssetTypeEnum = z.enum(["BACKGROUND", "SPRITE", "BGM", "SFX", "VIDEO"]);

export const VariableDefinitionSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(50),
  type: z.enum(['BOOLEAN', 'NUMBER', 'STRING']),
  defaultValue: z.union([z.boolean(), z.number(), z.string()])
})

export const StageSpriteSchema = z.object({
  id: z.string(),
  assetId: z.string(),
  layerAssetIds: z.array(z.string()).default([]),
  name: z.string().optional(),
  position: z.enum(["LEFT", "CENTER", "RIGHT"]).default("CENTER"),
  scale: z.number().min(0.2).max(2.5).default(1),
});

export const ChoiceOptionSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1).max(300),
  conditionVariableId: z.string().optional(),
  conditionOperator: z.enum(['==', '!=', '>', '<', '>=', '<=']).optional(),
  conditionValue: z.union([z.boolean(), z.number(), z.string()]).optional()
})

export const TransitionEnum = z.enum([
  'NONE',
  'FADE',
  'DISSOLVE',
  'SLIDE_LEFT',
  'SLIDE_RIGHT'
])

export const CameraEffectEnum = z.enum(['NONE', 'SHAKE', 'FLASH'])

export const DialogueNodeDataSchema = z.object({
  type: z.literal("DIALOGUE"),
  speaker: z.string().max(100).default(""),
  speakerColor: z.string().nullable().default(null),
  text: z.string().max(2000).default(""),
  backgroundAssetId: z.string().nullable().default(null),
  isUnlockableCG: z.boolean().default(false),
  sprites: z.array(StageSpriteSchema).default([]),
  voiceAssetId: z.string().nullable().default(null),
  transition: TransitionEnum.default("NONE"),
  cameraEffect: CameraEffectEnum.default("NONE"),
});

export const ChoiceNodeDataSchema = z.object({
  type: z.literal('CHOICE'),
  prompt: z.string().max(500).default(''),
  choices: z
    .array(ChoiceOptionSchema)
    .min(1)
    .default([{ id: 'choice-1', text: 'Continue' }])
})

export const VariableSetNodeDataSchema = z.object({
  type: z.literal('VARIABLE_SET'),
  variableId: z.string().min(1),
  operation: z.enum(['SET', 'ADD', 'SUBTRACT', 'TOGGLE']),
  value: z.union([z.boolean(), z.number(), z.string()])
})

export const ConditionNodeDataSchema = z.object({
  type: z.literal('CONDITION'),
  variableId: z.string().min(1),
  operator: z.enum(['==', '!=', '>', '<', '>=', '<=']),
  value: z.union([z.boolean(), z.number(), z.string()])
})

export const AudioNodeDataSchema = z.object({
  type: z.literal('AUDIO'),
  channel: z.enum(['BGM', 'SFX']),
  action: z.enum(['PLAY', 'STOP']),
  assetId: z.string().nullable().default(null),
  loop: z.boolean().default(true),
  volume: z.number().min(0).max(1).default(0.8)
})

export const EndNodeDataSchema = z.object({
  type: z.literal("END"),
  endingTitle: z.string().min(1).max(100).default("Good Ending"),
  endingSubtitle: z.string().max(300).default(""),
});

export const MinigameTypeEnum = z.enum([
  "BLACKJACK",
  "MEMORY_MATCH",
  "TIMING_BAR",
]);

export const MinigameDifficultyEnum = z.enum(["EASY", "NORMAL", "HARD"]);

export const MinigameNodeDataSchema = z.object({
  type: z.literal("MINIGAME"),
  gameType: MinigameTypeEnum.default("BLACKJACK"),
  title: z.string().min(1).max(100).default("Card Duel"),
  opponentName: z.string().max(80).default("Dealer"),
  difficulty: MinigameDifficultyEnum.default("NORMAL"),
  allowSkip: z.boolean().default(true),
  rewardVariableId: z.string().nullable().default(null),
  winPoints: z.number().int().default(10),
});
export const CallNodeDataSchema = z.object({
  type: z.literal("CALL"),
  targetLabel: z.string().min(1).max(100),
});

export const ReturnNodeDataSchema = z.object({
  type: z.literal("RETURN"),
});
export const CutsceneNodeDataSchema = z.object({
  type: z.literal("CUTSCENE"),
  videoAssetId: z.string().nullable().default(null),
  allowSkip: z.boolean().default(true),
});
export const HotspotSchema = z.object({
  id: z.string(),
  label: z.string().max(80).default("Inspect"),
  x: z.number().min(0).max(100).default(20),
  y: z.number().min(0).max(100).default(20),
  width: z.number().min(2).max(100).default(20),
  height: z.number().min(2).max(100).default(20),
  conditionVariableId: z.string().optional(),
  conditionOperator: z.enum(["==", "!=", ">", "<", ">=", "<="]).optional(),
  conditionValue: z.union([z.string(), z.number(), z.boolean()]).optional(),
});

export const ImagemapNodeDataSchema = z.object({
  type: z.literal("IMAGEMAP"),
  prompt: z.string().max(200).default("Click an area to explore"),
  backgroundAssetId: z.string().nullable().default(null),
  hotspots: z.array(HotspotSchema).default([]),
});

export const SceneNodeDataSchema = z.discriminatedUnion("type", [
  DialogueNodeDataSchema,
  ChoiceNodeDataSchema,
  VariableSetNodeDataSchema,
  ConditionNodeDataSchema,
  AudioNodeDataSchema,
  EndNodeDataSchema,
  MinigameNodeDataSchema,
  CallNodeDataSchema,
  ReturnNodeDataSchema,
  CutsceneNodeDataSchema,
  ImagemapNodeDataSchema,
]);

export const CreateProjectSchema = z.object({
  title: z.string().min(1, 'Title is required').max(100),
  description: z.string().max(500).optional(),
  visibility: VisibilityEnum.default('PRIVATE')
})

export const ProjectThemeSchema = z.object({
  showTitleScreen: z.boolean().default(true),
  subtitle: z.string().max(200).default(""),
  titleBgAssetId: z.string().nullable().default(null),
  titleBgmAssetId: z.string().nullable().default(null),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#6366f1"),
  textboxOpacity: z.number().min(0.4).max(1).default(0.9),
  fontFamily: z.enum(["SANS", "SERIF", "MONO"]).default("SANS"),
  hudVariableIds: z.array(z.string()).default([]),
});

export const UpdateProjectSchema = z.object({
  title: z.string().min(1).max(100).optional(),
  description: z.string().max(500).nullable().optional(),
  visibility: VisibilityEnum.optional(),
  variables: z.array(VariableDefinitionSchema).optional(),
  theme: ProjectThemeSchema.optional(),
  startNodeId: z.string().nullable().optional(),
});

export type VisibilityType = z.infer<typeof VisibilityEnum>;
export type AssetType = z.infer<typeof AssetTypeEnum>;
export type ProjectTheme = z.infer<typeof ProjectThemeSchema>;
export type VariableDefinition = z.infer<typeof VariableDefinitionSchema>;
export type StageSprite = z.infer<typeof StageSpriteSchema>;
export type ChoiceOption = z.infer<typeof ChoiceOptionSchema>;
export type SceneNodeData = z.infer<typeof SceneNodeDataSchema>;
