import { Suspense } from 'react'
import { notFound, redirect } from 'next/navigation'
import { connection } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { getCurrentUser } from '@/lib/session'
import {
  AssetTypeEnum,
  ProjectThemeSchema,
  SceneNodeDataSchema,
  VariableDefinitionSchema,
} from "@/lib/schemas/vn";
import { VNPlayer } from '@/components/player/VNPlayer'

type PageProps = {
  params: Promise<{ slug: string }>
}

async function PlayContent ({ params }: PageProps) {
  await connection()
  const { slug } = await params
  const user = await getCurrentUser()

  const project = await prisma.project.findUnique({
    where: { slug },
    include: {
      author: { select: { name: true } },
      assets: true,
      nodes: { orderBy: { order: 'asc' } },
      edges: true
    }
  })

  if (!project) notFound()

  const isAuthor = Boolean(user?.id && user.id === project.authorId)

  if (project.visibility === 'PRIVATE' && !isAuthor) {
    notFound()
  }

  if (project.visibility === 'AUTH_REQUIRED' && !user?.id) {
    redirect(`/login?callbackUrl=${encodeURIComponent(`/play/${slug}`)}`)
  }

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
    order: n.order,
    data: SceneNodeDataSchema.parse(JSON.parse(n.data))
  }))

  const edges = project.edges.map(e => ({
    id: e.id,
    sourceNodeId: e.sourceNodeId,
    targetNodeId: e.targetNodeId,
    sourceHandle: e.sourceHandle
  }))

  return (
    <VNPlayer
      story={{
        projectId: project.id,
        title: project.title,
        authorName: project.author.name || 'Unknown Creator',
        isAuthor,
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

export default function PlayPage (props: PageProps) {
  return (
    <Suspense
      fallback={
        <div className='flex h-screen items-center justify-center bg-black text-sm text-zinc-400'>
          Loading visual novel...
        </div>
      }
    >
      <PlayContent {...props} />
    </Suspense>
  )
}
