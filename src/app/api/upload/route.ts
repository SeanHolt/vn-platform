import { NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import crypto from "crypto";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { AssetTypeEnum } from "@/lib/schemas/vn";

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB (supports animated .webm/.mp4 scenes)

const ALLOWED_VIDEO_TYPES = new Set(["video/webm", "video/mp4"]);

const ALLOWED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

const ALLOWED_AUDIO_TYPES = new Set([
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/ogg",
  "audio/webm",
]);

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await req.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json({ error: "Invalid form data" }, { status: 400 });
  }

  const file = formData.get("file");
  const projectId = formData.get("projectId");
  const rawType = formData.get("type");
  const customName = formData.get("name");

  if (!(file instanceof File) || typeof projectId !== "string") {
    return NextResponse.json(
      { error: "File and projectId are required" },
      { status: 400 }
    );
  }

  const parsedType = AssetTypeEnum.safeParse(rawType);
  if (!parsedType.success) {
    return NextResponse.json({ error: "Invalid asset type" }, { status: 400 });
  }

  const project = await prisma.project.findFirst({
    where: { id: projectId, authorId: session.user.id },
  });
  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }
  if (file.size === 0 || file.size > MAX_FILE_SIZE) {
    return NextResponse.json(
      { error: "File must be between 1 byte and 15MB" },
      { status: 400 }
    );
  }

  const assetType = parsedType.data;
  const isImage = parsedType.data === "BACKGROUND" || parsedType.data === "SPRITE";
  const isVideo = parsedType.data === "VIDEO";
  const allowedSet = isImage
    ? ALLOWED_IMAGE_TYPES
    : isVideo
    ? ALLOWED_VIDEO_TYPES
    : ALLOWED_AUDIO_TYPES;
  if (!allowedSet.has(file.type)) {
    return NextResponse.json(
      { error: `Unsupported MIME type (${file.type}) for ${parsedType.data}` },
      { status: 400 }
    );
  }

  const ext =
    path.extname(file.name).toLowerCase() ||
    (isImage ? ".png" : isVideo ? ".webm" : ".mp3");
  const safeExt = ext.replace(/[^a-z0-9.]/g, "");
  const uniqueName = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}${safeExt}`;

  const uploadDir = path.join(process.cwd(), "public", "uploads", projectId);
  await mkdir(uploadDir, { recursive: true });

  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(path.join(uploadDir, uniqueName), buffer);

  const publicUrl = `/uploads/${projectId}/${uniqueName}`;
  const displayName =
    typeof customName === "string" && customName.trim()
      ? customName.trim().slice(0, 80)
      : file.name.slice(0, 80);

  const asset = await prisma.asset.create({
    data: {
      projectId,
      name: displayName,
      type: assetType,
      url: publicUrl,
    },
  });

  return NextResponse.json({ asset }, { status: 201 });
}
