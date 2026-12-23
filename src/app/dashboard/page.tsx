import { Suspense } from 'react'
import { prisma } from '@/lib/prisma'
import { requireUser } from '@/lib/session'
import { DashboardClient } from '@/components/dashboard/DashboardClient'
import { connection } from 'next/server'

async function DashboardContent () {
  await connection()
  const user = await requireUser()

  const rawProjects = await prisma.project.findMany({
    where: { authorId: user.id },
    orderBy: { updatedAt: 'desc' },
    include: {
      _count: { select: { nodes: true, assets: true } }
    }
  })

  const projects = rawProjects.map(p => ({
    id: p.id,
    title: p.title,
    slug: p.slug,
    description: p.description,
    visibility: p.visibility,
    updatedAt: p.updatedAt.toISOString(),
    nodeCount: p._count.nodes,
    assetCount: p._count.assets
  }))

  return (
    <DashboardClient
      userName={user.name || user.email || 'Creator'}
      initialProjects={projects}
    />
  )
}

export default function DashboardPage () {
  return (
    <Suspense
      fallback={
        <div className='flex min-h-screen items-center justify-center bg-zinc-950 text-sm text-zinc-400'>
          Loading dashboard...
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  )
}
