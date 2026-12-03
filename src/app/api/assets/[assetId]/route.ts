import { NextResponse } from "next/server";
import { unlink } from "fs/promises";
import path from "path";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

type RouteContext = {
  params: Promise<{ assetId: string }>;
};

export async function DELETE(_req: Request, context: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { assetId } = await context.params;
  const asset = await prisma.asset.findUnique({
    where: { id: assetId },
    include: { project: { select: { authorId: true } } },
  });

  if (!asset || asset.project.authorId !== session.user.id) {
    return NextResponse.json({ error: "Asset not found" }, { status: 404 });
  }

  if (asset.url.startsWith("/uploads/")) {
    const filePath = path.join(process.cwd(), "public", asset.url);
    await unlink(filePath).catch(() => null);
  }

  await prisma.asset.delete({ where: { id: assetId } });
  return NextResponse.json({ deleted: true });
}
