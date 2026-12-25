import "dotenv/config";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import zlib from "zlib";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaLibSql } from "@prisma/adapter-libsql";

const adapter = new PrismaLibSql({
  url: process.env.DATABASE_URL ?? "file:./prisma/dev.db",
});
const prisma = new PrismaClient({ adapter });

function createGradientPng(
  width: number,
  height: number,
  topRgb: [number, number, number],
  bottomRgb: [number, number, number],
  alpha = 255
): Buffer {
  const rowSize = 1 + width * 4;
  const raw = Buffer.alloc(rowSize * height);
  for (let y = 0; y < height; y += 1) {
    const t = y / Math.max(1, height - 1);
    const r = Math.round(topRgb[0] + (bottomRgb[0] - topRgb[0]) * t);
    const g = Math.round(topRgb[1] + (bottomRgb[1] - topRgb[1]) * t);
    const b = Math.round(topRgb[2] + (bottomRgb[2] - topRgb[2]) * t);
    const rowOffset = y * rowSize;
    raw[rowOffset] = 0;
    for (let x = 0; x < width; x += 1) {
      const px = rowOffset + 1 + x * 4;
      raw[px] = r;
      raw[px + 1] = g;
      raw[px + 2] = b;
      raw[px + 3] = alpha;
    }
  }

  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crcTable[n] = c;
  }
  const crc32 = (buf: Buffer) => {
    let crc = 0xffffffff;
    for (let i = 0; i < buf.length; i += 1) {
      crc = crcTable[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const typeBuf = Buffer.from(type, "ascii");
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
    return Buffer.concat([len, typeBuf, data, crcBuf]);
  };

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function createToneWav(freqHz = 440, durationSec = 1): Buffer {
  const sampleRate = 8000;
  const numSamples = sampleRate * durationSec;
  const dataSize = numSamples * 2;
  const buf = Buffer.alloc(44 + dataSize);

  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < numSamples; i += 1) {
    const env = Math.max(0, 1 - i / numSamples);
    const sample = Math.sin((2 * Math.PI * freqHz * i) / sampleRate) * 0.2 * env;
    buf.writeInt16LE(Math.round(sample * 32767), 44 + i * 2);
  }
  return buf;
}
async function seedObservatory(authorId: string) {
  const slug = "the-midnight-observatory-demo";
  await prisma.project.deleteMany({ where: { slug } });

  const project = await prisma.project.create({
    data: {
      title: "The Midnight Observatory",
      slug,
      description:
        "A demo mystery visual novel featuring branching choices, trust & key flags, camera effects, unlockable CGs, and 2 endings.",
      visibility: "PUBLIC",
      authorId,
      variables: JSON.stringify([
        { id: "var_trust", name: "trust", type: "NUMBER", defaultValue: 0 },
        { id: "var_key", name: "has_star_key", type: "BOOLEAN", defaultValue: false },
      ]),
    },
  });

  const dir = path.join(process.cwd(), "public", "uploads", project.id);
  await mkdir(dir, { recursive: true });

  await writeFile(path.join(dir, "bg_dome.png"), createGradientPng(640, 360, [15, 23, 42], [49, 46, 129]));
  await writeFile(path.join(dir, "cg_comet.png"), createGradientPng(640, 360, [30, 27, 75], [14, 165, 233]));
  await writeFile(path.join(dir, "spr_astra.png"), createGradientPng(180, 320, [129, 140, 248], [67, 56, 202], 235));
  await writeFile(path.join(dir, "spr_marcus.png"), createGradientPng(180, 320, [52, 211, 153], [6, 95, 70], 235));
  await writeFile(path.join(dir, "sfx_chime.wav"), createToneWav(587.33, 1));

  const [bgDome, cgComet, sprAstra, sprMarcus, sfxChime] = await Promise.all([
    prisma.asset.create({ data: { projectId: project.id, name: "Observatory Dome", type: "BACKGROUND", url: `/uploads/${project.id}/bg_dome.png` } }),
    prisma.asset.create({ data: { projectId: project.id, name: "Silver Comet CG", type: "BACKGROUND", url: `/uploads/${project.id}/cg_comet.png` } }),
    prisma.asset.create({ data: { projectId: project.id, name: "Astra", type: "SPRITE", url: `/uploads/${project.id}/spr_astra.png` } }),
    prisma.asset.create({ data: { projectId: project.id, name: "Marcus", type: "SPRITE", url: `/uploads/${project.id}/spr_marcus.png` } }),
    prisma.asset.create({ data: { projectId: project.id, name: "Starlight Chime", type: "SFX", url: `/uploads/${project.id}/sfx_chime.wav` } }),
  ]);

  const nodes = [
    {
      id: "obs_1",
      type: "DIALOGUE",
      order: 0,
      posX: 80,
      posY: 160,
      data: {
        type: "DIALOGUE",
        speaker: "Astra",
        text: "Welcome to the Midnight Observatory! The comet passes overhead in ten minutes.",
        backgroundAssetId: bgDome.id,
        isUnlockableCG: false,
        sprites: [{ id: "s1", assetId: sprAstra.id, name: "Astra", position: "LEFT", scale: 1 }],
        voiceAssetId: sfxChime.id,
        transition: "FADE",
        cameraEffect: "NONE",
      },
    },
    {
      id: "obs_2",
      type: "CHOICE",
      order: 1,
      posX: 360,
      posY: 160,
      data: {
        type: "CHOICE",
        prompt: "Marcus is guarding the brass telescope console. How do you proceed?",
        choices: [
          { id: "ch_desk", text: "Search the archive desk for the Star Key" },
          { id: "ch_rush", text: "Try to force the telescope shutters open" },
        ],
      },
    },
    {
      id: "obs_3",
      type: "VARIABLE_SET",
      order: 2,
      posX: 660,
      posY: 60,
      data: { type: "VARIABLE_SET", variableId: "var_key", operation: "SET", value: true },
    },
    {
      id: "obs_4",
      type: "VARIABLE_SET",
      order: 3,
      posX: 920,
      posY: 60,
      data: { type: "VARIABLE_SET", variableId: "var_trust", operation: "ADD", value: 1 },
    },
    {
      id: "obs_5",
      type: "CONDITION",
      order: 4,
      posX: 1180,
      posY: 160,
      data: { type: "CONDITION", variableId: "var_key", operator: "==", value: true },
    },
    {
      id: "obs_6",
      type: "DIALOGUE",
      order: 5,
      posX: 1460,
      posY: 60,
      data: {
        type: "DIALOGUE",
        speaker: "Marcus",
        text: "The Star Key fits! Look at the sky—trust level is now {trust}, and the comet is blazing right above us!",
        backgroundAssetId: cgComet.id,
        isUnlockableCG: true,
        sprites: [
          { id: "s2", assetId: sprAstra.id, name: "Astra", position: "LEFT", scale: 1 },
          { id: "s3", assetId: sprMarcus.id, name: "Marcus", position: "RIGHT", scale: 1.05 },
        ],
        voiceAssetId: sfxChime.id,
        transition: "DISSOLVE",
        cameraEffect: "FLASH",
      },
    },
    {
      id: "obs_end_good",
      type: "END",
      order: 6,
      posX: 1740,
      posY: 60,
      data: {
        type: "END",
        endingTitle: "Ending 1: The Silver Comet",
        endingSubtitle: "You unlocked the dome and captured the comet CG in your gallery!",
      },
    },
    {
      id: "obs_7",
      type: "DIALOGUE",
      order: 7,
      posX: 1460,
      posY: 280,
      data: {
        type: "DIALOGUE",
        speaker: "Marcus",
        text: "Careful! The iron gears jammed when you forced the lever without the Star Key.",
        backgroundAssetId: bgDome.id,
        isUnlockableCG: false,
        sprites: [{ id: "s4", assetId: sprMarcus.id, name: "Marcus", position: "CENTER", scale: 1 }],
        voiceAssetId: null,
        transition: "NONE",
        cameraEffect: "SHAKE",
      },
    },
    {
      id: "obs_end_bad",
      type: "END",
      order: 8,
      posX: 1740,
      posY: 280,
      data: {
        type: "END",
        endingTitle: "Ending 2: Closed Shutters",
        endingSubtitle: "Try searching the archive desk next time to find the Star Key.",
      },
    },
  ];

  const edges = [
    { id: "e_obs_1", sourceNodeId: "obs_1", targetNodeId: "obs_2", sourceHandle: "default" },
    { id: "e_obs_2", sourceNodeId: "obs_2", targetNodeId: "obs_3", sourceHandle: "ch_desk" },
    { id: "e_obs_3", sourceNodeId: "obs_2", targetNodeId: "obs_5", sourceHandle: "ch_rush" },
    { id: "e_obs_4", sourceNodeId: "obs_3", targetNodeId: "obs_4", sourceHandle: "default" },
    { id: "e_obs_5", sourceNodeId: "obs_4", targetNodeId: "obs_5", sourceHandle: "default" },
    { id: "e_obs_6", sourceNodeId: "obs_5", targetNodeId: "obs_6", sourceHandle: "true" },
    { id: "e_obs_7", sourceNodeId: "obs_6", targetNodeId: "obs_end_good", sourceHandle: "default" },
    { id: "e_obs_8", sourceNodeId: "obs_5", targetNodeId: "obs_7", sourceHandle: "false" },
    { id: "e_obs_9", sourceNodeId: "obs_7", targetNodeId: "obs_end_bad", sourceHandle: "default" },
  ];

  await prisma.sceneNode.createMany({
    data: nodes.map((n) => ({
      id: n.id,
      projectId: project.id,
      type: n.type,
      order: n.order,
      posX: n.posX,
      posY: n.posY,
      data: JSON.stringify(n.data),
    })),
  });

  await prisma.storyEdge.createMany({
    data: edges.map((e) => ({ ...e, projectId: project.id })),
  });

  await prisma.project.update({
    where: { id: project.id },
    data: {
      startNodeId: "obs_1",
      theme: JSON.stringify({
        showTitleScreen: true,
        subtitle: "An Interactive Mystery Sample Project",
        titleBgAssetId: bgDome.id,
        titleBgmAssetId: null,
        accentColor: "#6366f1",
        textboxOpacity: 0.9,
        fontFamily: "SERIF",
      }),
    },
  });
}
async function seedNeonCourier(authorId: string) {
  const slug = "neon-courier-sector-7-demo";
  await prisma.project.deleteMany({ where: { slug } });

  const project = await prisma.project.create({
    data: {
      title: "Neon Courier: Sector 7",
      slug,
      description:
        "A cyberpunk micro-VN showcasing monospace theme styling, variable interpolation, and conditional choice options.",
      visibility: "PUBLIC",
      authorId,
      variables: JSON.stringify([
        { id: "var_credits", name: "credits", type: "NUMBER", defaultValue: 50 },
      ]),
    },
  });

  const dir = path.join(process.cwd(), "public", "uploads", project.id);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, "bg_alley.png"), createGradientPng(640, 360, [9, 13, 22], [17, 94, 89]));
  await writeFile(path.join(dir, "spr_fixer.png"), createGradientPng(180, 320, [45, 212, 191], [15, 118, 110], 235));

  const bgAlley = await prisma.asset.create({
    data: { projectId: project.id, name: "Sector 7 Alley", type: "BACKGROUND", url: `/uploads/${project.id}/bg_alley.png` },
  });
  const sprFixer = await prisma.asset.create({
    data: { projectId: project.id, name: "Vex (Fixer)", type: "SPRITE", url: `/uploads/${project.id}/spr_fixer.png` },
  });

  const nodes = [
    {
      id: "nc_1",
      type: "DIALOGUE",
      order: 0,
      posX: 100,
      posY: 140,
      data: {
        type: "DIALOGUE",
        speaker: "Vex",
        text: "Rain's pouring in Sector 7. You've got {credits} credits on your chip—want an encrypted pass?",
        backgroundAssetId: bgAlley.id,
        isUnlockableCG: false,
        sprites: [{ id: "ns1", assetId: sprFixer.id, name: "Vex", position: "CENTER", scale: 1 }],
        voiceAssetId: null,
        transition: "SLIDE_LEFT",
        cameraEffect: "NONE",
      },
    },
    {
      id: "nc_2",
      type: "CHOICE",
      order: 1,
      posX: 400,
      posY: 140,
      data: {
        type: "CHOICE",
        prompt: "Choose your next move (Current Credits: {credits})",
        choices: [
          {
            id: "nc_buy",
            text: "Buy Encrypted Pass (Requires 50+ credits)",
            conditionVariableId: "var_credits",
            conditionOperator: ">=",
            conditionValue: 50,
          },
          { id: "nc_walk", text: "Slip past the checkpoint on foot" },
        ],
      },
    },
    {
      id: "nc_end_1",
      type: "END",
      order: 2,
      posX: 720,
      posY: 60,
      data: {
        type: "END",
        endingTitle: "Ending A: VIP Clearance",
        endingSubtitle: "You used your credits to walk straight through the orbital gate.",
      },
    },
    {
      id: "nc_end_2",
      type: "END",
      order: 3,
      posX: 720,
      posY: 240,
      data: {
        type: "END",
        endingTitle: "Ending B: Shadow Runner",
        endingSubtitle: "You kept your credits and vanished into the rain.",
      },
    },
  ];

  const edges = [
    { id: "e_nc_1", sourceNodeId: "nc_1", targetNodeId: "nc_2", sourceHandle: "default" },
    { id: "e_nc_2", sourceNodeId: "nc_2", targetNodeId: "nc_end_1", sourceHandle: "nc_buy" },
    { id: "e_nc_3", sourceNodeId: "nc_2", targetNodeId: "nc_end_2", sourceHandle: "nc_walk" },
  ];

  await prisma.sceneNode.createMany({
    data: nodes.map((n) => ({
      id: n.id,
      projectId: project.id,
      type: n.type,
      order: n.order,
      posX: n.posX,
      posY: n.posY,
      data: JSON.stringify(n.data),
    })),
  });

  await prisma.storyEdge.createMany({
    data: edges.map((e) => ({ ...e, projectId: project.id })),
  });

  await prisma.project.update({
    where: { id: project.id },
    data: {
      startNodeId: "nc_1",
      theme: JSON.stringify({
        showTitleScreen: true,
        subtitle: "Cyberpunk Conditional Choice Demo",
        titleBgAssetId: bgAlley.id,
        titleBgmAssetId: null,
        accentColor: "#14b8a6",
        textboxOpacity: 0.92,
        fontFamily: "MONO",
      }),
    },
  });
}

async function main() {
  const passwordHash = await bcrypt.hash("password123", 10);
  const demoUser = await prisma.user.upsert({
    where: { email: "demo@vnstudio.dev" },
    update: {},
    create: {
      email: "demo@vnstudio.dev",
      name: "VN Studio Demo",
      passwordHash,
    },
  });

  await seedObservatory(demoUser.id);
  await seedNeonCourier(demoUser.id);
  console.log("Seeded demo user (demo@vnstudio.dev / password123) and 2 sample projects!");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
