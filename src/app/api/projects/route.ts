import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { CreateProjectSchema } from "@/lib/schemas/vn";

function generateSlug(title: string): string {
  const base = title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  const suffix = Math.random().toString(36).substring(2, 7);
  return `${base || "vn-project"}-${suffix}`;
}

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const projects = await prisma.project.findMany({
    where: { authorId: session.user.id },
    orderBy: { updatedAt: "desc" },
    include: {
      _count: { select: { nodes: true, assets: true } },
    },
  });

  return NextResponse.json({ projects });
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const authorExists = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true },
  });
  if (!authorExists) {
    return NextResponse.json(
      { error: "Session expired — please sign in again" },
      { status: 401 }
    );
  }

  const authorId = session.user.id;
  const body = await req.json().catch(() => null);
  const parsed = CreateProjectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid project data", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const slug = generateSlug(parsed.data.title);

  const project = await prisma.$transaction(async (tx) => {
    const created = await tx.project.create({
      data: {
        title: parsed.data.title,
        slug,
        description: parsed.data.description ?? null,
        visibility: parsed.data.visibility,
        authorId,
      },
    });

    const firstNode = await tx.sceneNode.create({
      data: {
        projectId: created.id,
        type: "DIALOGUE",
        order: 0,
        posX: 120,
        posY: 160,
        data: JSON.stringify({
          type: "DIALOGUE",
          speaker: "Narrator",
          text: "Welcome to your new visual novel!",
          backgroundAssetId: null,
          sprites: [],
          voiceAssetId: null,
        }),
      },
    });

    return tx.project.update({
      where: { id: created.id },
      data: { startNodeId: firstNode.id },
    });
  });

  return NextResponse.json({ project }, { status: 201 });
}
