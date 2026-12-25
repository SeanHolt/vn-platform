import { NextResponse } from 'next/server'
import { mkdir, unlink, writeFile } from 'fs/promises'
import path from 'path'
import crypto from 'crypto'
import { auth } from '@/auth'
import { prisma } from '@/lib/prisma'

type RouteContext = {
  params: Promise<{ assetId: string }>
}

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB

const ALLOWED_VIDEO_TYPES = new Set(["video/webm", "video/mp4"]);

const ALLOWED_IMAGE_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif'
])

const ALLOWED_AUDIO_TYPES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/ogg',
  'audio/webm'
])

export async function PUT (req: Request, context: RouteContext) {
  const session = await auth()
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { assetId } = await context.params
  const asset = await prisma.asset.findUnique({
    where: { id: assetId },
    include: { project: { select: { id: true, authorId: true } } }
  })

  if (!asset || asset.project.authorId !== session.user.id) {
    return NextResponse.json({ error: 'Asset not found' }, { status: 404 })
  }

  const formData = await req.formData().catch(() => null)
  const file = formData?.get('file')
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: 'Replacement file is required' },
      { status: 400 }
    )
  }

  if (file.size === 0 || file.size > MAX_FILE_SIZE) {
    return NextResponse.json(
      { error: 'File must be between 1 byte and 15MB' },
      { status: 400 }
    )
  }

  const isImage = asset.type === "BACKGROUND" || asset.type === "SPRITE";
  const isVideo = asset.type === "VIDEO";
  const allowedSet = isImage
    ? ALLOWED_IMAGE_TYPES
    : isVideo
    ? ALLOWED_VIDEO_TYPES
    : ALLOWED_AUDIO_TYPES;
  if (!allowedSet.has(file.type)) {
    return NextResponse.json(
      { error: `Unsupported MIME type (${file.type}) for ${asset.type}` },
      { status: 400 }
    );
  }

  const ext =
    path.extname(file.name).toLowerCase() ||
    (isImage ? ".png" : isVideo ? ".webm" : ".mp3");
  const safeExt = ext.replace(/[^a-z0-9.]/g, '')
  const uniqueName = `${Date.now()}-${crypto
    .randomBytes(4)
    .toString('hex')}${safeExt}`

  const uploadDir = path.join(
    process.cwd(),
    'public',
    'uploads',
    asset.project.id
  )
  await mkdir(uploadDir, { recursive: true })

  const buffer = Buffer.from(await file.arrayBuffer())
  await writeFile(path.join(uploadDir, uniqueName), buffer)

  if (asset.url.startsWith('/uploads/')) {
    const oldPath = path.join(process.cwd(), 'public', asset.url)
    await unlink(oldPath).catch(() => null)
  }

  const updated = await prisma.asset.update({
    where: { id: assetId },
    data: { url: `/uploads/${asset.project.id}/${uniqueName}` }
  })

  return NextResponse.json({ asset: updated })
}

export async function DELETE (_req: Request, context: RouteContext) {
  const session = await auth()
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { assetId } = await context.params
  const asset = await prisma.asset.findUnique({
    where: { id: assetId },
    include: { project: { select: { authorId: true } } }
  })

  if (!asset || asset.project.authorId !== session.user.id) {
    return NextResponse.json({ error: 'Asset not found' }, { status: 404 })
  }

  if (asset.url.startsWith('/uploads/')) {
    const filePath = path.join(process.cwd(), 'public', asset.url)
    await unlink(filePath).catch(() => null)
  }

  await prisma.asset.delete({ where: { id: assetId } })
  return NextResponse.json({ deleted: true })
}
