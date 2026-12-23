import { NextResponse } from 'next/server'
import { mkdir, writeFile } from 'fs/promises'
import path from 'path'
import crypto from 'crypto'
import zlib from 'zlib'
import { z } from 'zod'
import { auth } from '@/auth'
import { prisma } from '@/lib/prisma'
import { AssetTypeEnum } from '@/lib/schemas/vn'

const DummyBatchSchema = z.object({
  projectId: z.string().min(1),
  items: z.array(
    z.object({
      name: z.string().min(1).max(80),
      type: AssetTypeEnum
    })
  )
})

function createSolidPng (
  width: number,
  height: number,
  rgba: [number, number, number, number]
): Buffer {
  const rowSize = 1 + width * 4
  const raw = Buffer.alloc(rowSize * height)
  for (let y = 0; y < height; y += 1) {
    const rowOffset = y * rowSize
    raw[rowOffset] = 0 // filter: None
    for (let x = 0; x < width; x += 1) {
      const px = rowOffset + 1 + x * 4
      raw[px] = rgba[0]
      raw[px + 1] = rgba[1]
      raw[px + 2] = rgba[2]
      raw[px + 3] = rgba[3]
    }
  }

  const crcTable = new Uint32Array(256)
  for (let n = 0; n < 256; n += 1) {
    let c = n
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    crcTable[n] = c
  }
  const crc32 = (buf: Buffer) => {
    let crc = 0xffffffff
    for (let i = 0; i < buf.length; i += 1) {
      crc = crcTable[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8)
    }
    return (crc ^ 0xffffffff) >>> 0
  }
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4)
    len.writeUInt32BE(data.length, 0)
    const typeBuf = Buffer.from(type, 'ascii')
    const crcBuf = Buffer.alloc(4)
    crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0)
    return Buffer.concat([len, typeBuf, data, crcBuf])
  }

  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // RGBA
  const compressed = zlib.deflateSync(raw)

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', compressed),
    chunk('IEND', Buffer.alloc(0))
  ])
}

function createSilentWav (durationSec = 1): Buffer {
  const sampleRate = 8000
  const numSamples = sampleRate * durationSec
  const dataSize = numSamples * 2
  const buf = Buffer.alloc(44 + dataSize)

  buf.write('RIFF', 0)
  buf.writeUInt32LE(36 + dataSize, 4)
  buf.write('WAVE', 8)
  buf.write('fmt ', 12)
  buf.writeUInt32LE(16, 16) // PCM
  buf.writeUInt16LE(1, 20) // Linear PCM
  buf.writeUInt16LE(1, 22) // Mono
  buf.writeUInt32LE(sampleRate, 24)
  buf.writeUInt32LE(sampleRate * 2, 28) // Byte rate
  buf.writeUInt16LE(2, 32) // Block align
  buf.writeUInt16LE(16, 34) // Bits per sample
  buf.write('data', 36)
  buf.writeUInt32LE(dataSize, 40)
  return buf
}
export async function POST (req: Request) {
  const session = await auth()
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await req.json().catch(() => null)
  const parsed = DummyBatchSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid dummy asset request', issues: parsed.error.flatten() },
      { status: 400 }
    )
  }

  const { projectId, items } = parsed.data
  const project = await prisma.project.findFirst({
    where: { id: projectId, authorId: session.user.id }
  })
  if (!project) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 })
  }

  const uploadDir = path.join(process.cwd(), 'public', 'uploads', projectId)
  await mkdir(uploadDir, { recursive: true })

  const createdAssets = []

  for (const item of items) {
    const isImage = item.type === 'BACKGROUND' || item.type === 'SPRITE'
    const ext = isImage ? '.png' : '.wav'
    const fileName = `dummy-${Date.now()}-${crypto
      .randomBytes(4)
      .toString('hex')}${ext}`

    const fileBuffer =
      item.type === 'BACKGROUND'
        ? createSolidPng(320, 180, [30, 34, 58, 255])
        : item.type === 'SPRITE'
        ? createSolidPng(120, 220, [99, 102, 241, 210])
        : createSilentWav(1)

    await writeFile(path.join(uploadDir, fileName), fileBuffer)

    const asset = await prisma.asset.create({
      data: {
        projectId,
        name: item.name,
        type: item.type,
        url: `/uploads/${projectId}/${fileName}`
      }
    })
    createdAssets.push(asset)
  }

  return NextResponse.json({ assets: createdAssets }, { status: 201 })
}
