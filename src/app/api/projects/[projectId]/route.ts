import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { UpdateProjectSchema } from "@/lib/schemas/vn";

type RouteContext = {
  params: Promise<{ projectId: string }>;
};

export async function GET(_req: Request, context: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { projectId } = await context.params;
  const project = await prisma.project.findFirst({
    where: { id: projectId, authorId: session.user.id },
    include: {
      assets: { orderBy: { createdAt: "desc" } },
      nodes: { orderBy: { order: "asc" } },
      edges: true,
    },
  });

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  return NextResponse.json({ project });
}

export async function PATCH(req: Request, context: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { projectId } = await context.params;
  const existing = await prisma.project.findFirst({
    where: { id: projectId, authorId: session.user.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  const parsed = UpdateProjectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid update payload", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { variables, theme, ...rest } = parsed.data;

  const project = await prisma.project.update({
    where: { id: projectId },
    data: {
      ...rest,
      ...(variables !== undefined ? { variables: JSON.stringify(variables) } : {}),
      ...(theme !== undefined ? { theme: JSON.stringify(theme) } : {}),
    },
  });

  return NextResponse.json({ project });
}

export async function DELETE(_req: Request, context: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { projectId } = await context.params;
  const existing = await prisma.project.findFirst({
    where: { id: projectId, authorId: session.user.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  await prisma.project.delete({ where: { id: projectId } });
  return NextResponse.json({ deleted: true });
}
