import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { requireUser } from '@/lib/session'
import {
  AssetTypeEnum,
  ProjectThemeSchema,
  SceneNodeDataSchema,
  VariableDefinitionSchema,
} from "@/lib/schemas/vn";
import { EditorWorkspace } from '@/components/editor/EditorWorkspace'
import { connection } from 'next/server'

type PageProps = {
  params: Promise<{ projectId: string }>
}

async function EditorContent ({ params }: PageProps) {
  await connection()
  const user = await requireUser()
  const { projectId } = await params

  const project = await prisma.project.findFirst({
    where: { id: projectId, authorId: user.id },
    include: {
      assets: { orderBy: { createdAt: 'desc' } },
      nodes: { orderBy: { order: 'asc' } },
      edges: true
    }
  })

  if (!project) notFound()

  const variables = z
    .array(VariableDefinitionSchema)
    .catch([])
    .parse(JSON.parse(project.variables || "[]"));

  const theme = ProjectThemeSchema.catch(ProjectThemeSchema.parse({})).parse(
    JSON.parse(project.theme || "{}")
  );

  const assets = project.assets.map(a => ({
    id: a.id,
    name: a.name,
    type: AssetTypeEnum.parse(a.type),
    url: a.url
  }))

  const nodes = project.nodes.map(n => ({
    id: n.id,
    type: SceneNodeDataSchema.parse(JSON.parse(n.data)).type,
    order: n.order,
    posX: n.posX,
    posY: n.posY,
    data: SceneNodeDataSchema.parse(JSON.parse(n.data))
  }))

  const edges = project.edges.map(e => ({
    id: e.id,
    sourceNodeId: e.sourceNodeId,
    targetNodeId: e.targetNodeId,
    sourceHandle: e.sourceHandle,
    label: e.label
  }))

  return (
    <EditorWorkspace
      initialData={{
        projectId: project.id,
        title: project.title,
        slug: project.slug,
        visibility: project.visibility,
        startNodeId: project.startNodeId,
        variables,
        theme,
        assets,
        nodes,
        edges
      }}
    />
  )
}

export default function EditorPage (props: PageProps) {
  return (
    <Suspense
      fallback={
        <div className='flex h-screen items-center justify-center bg-zinc-950 text-sm text-zinc-400'>
          Loading VN Studio Editor...
        </div>
      }
    >
      <EditorContent {...props} />
    </Suspense>
  )
}
