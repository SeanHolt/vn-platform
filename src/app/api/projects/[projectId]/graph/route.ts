import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/auth'
import { prisma } from '@/lib/prisma'
import {
  ProjectThemeSchema,
  SceneNodeDataSchema,
  VariableDefinitionSchema,
} from "@/lib/schemas/vn";

type RouteContext = {
  params: Promise<{ projectId: string }>
}

const SyncNodeSchema = z.object({
  id: z.string().min(1),
  type: z.enum([
    "DIALOGUE",
    "CHOICE",
    "CONDITION",
    "VARIABLE_SET",
    "AUDIO",
    "END",
    "MINIGAME",
    "CALL",
    "RETURN",
    "CUTSCENE",
    "IMAGEMAP",
  ]),
  order: z.number().int().min(0),
  posX: z.number(),
  posY: z.number(),
  data: SceneNodeDataSchema
})

const SyncEdgeSchema = z.object({
  id: z.string().min(1),
  sourceNodeId: z.string().min(1),
  targetNodeId: z.string().min(1),
  sourceHandle: z.string().nullable().optional(),
  label: z.string().nullable().optional()
})

const SyncGraphPayloadSchema = z.object({
  startNodeId: z.string().nullable(),
  variables: z.array(VariableDefinitionSchema),
  theme: ProjectThemeSchema.optional(),
  nodes: z.array(SyncNodeSchema),
  edges: z.array(SyncEdgeSchema),
});
export async function PUT (req: Request, context: RouteContext) {
  const session = await auth()
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { projectId } = await context.params
  const existing = await prisma.project.findFirst({
    where: { id: projectId, authorId: session.user.id }
  })
  if (!existing) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 })
  }

  const body = await req.json().catch(() => null)
  const parsed = SyncGraphPayloadSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid graph payload', issues: parsed.error.flatten() },
      { status: 400 }
    )
  }

  const { startNodeId, variables, theme, nodes, edges } = parsed.data;

  await prisma.$transaction(async (tx) => {
    await tx.storyEdge.deleteMany({ where: { projectId } });
    await tx.sceneNode.deleteMany({ where: { projectId } });

    if (nodes.length > 0) {
      await tx.sceneNode.createMany({
        data: nodes.map((n) => ({
          id: n.id,
          projectId,
          type: n.type,
          order: n.order,
          posX: n.posX,
          posY: n.posY,
          data: JSON.stringify(n.data),
        })),
      });
    }

    if (edges.length > 0) {
      await tx.storyEdge.createMany({
        data: edges.map((e) => ({
          id: e.id,
          projectId,
          sourceNodeId: e.sourceNodeId,
          targetNodeId: e.targetNodeId,
          sourceHandle: e.sourceHandle ?? null,
          label: e.label ?? null,
        })),
      });
    }

    await tx.project.update({
      where: { id: projectId },
      data: {
        startNodeId,
        variables: JSON.stringify(variables),
        ...(theme ? { theme: JSON.stringify(theme) } : {}),
      },
    });
  });
  return NextResponse.json({ saved: true })
}
