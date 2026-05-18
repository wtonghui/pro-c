import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { minioClient, BUCKET_NAME } from "@/lib/minio";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const result = await prisma.$queryRawUnsafe<{ token: string; objectPath: string; expiresAt: Date }[]>(
    `SELECT "token", "objectPath", "expiresAt" FROM "FileToken" WHERE "token" = $1 LIMIT 1`,
    token
  );

  if (result.length === 0 || new Date(result[0].expiresAt) < new Date()) {
    return new Response("链接已过期或不存在", { status: 404 });
  }

  const { objectPath } = result[0];

  try {
    const stream = await minioClient.getObject(BUCKET_NAME, objectPath);
    const chunks: Buffer[] = [];
    for await (const chunk of stream) {
      chunks.push(chunk);
    }
    const buffer = Buffer.concat(chunks);

    return new Response(buffer, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch {
    return new Response("文件不存在", { status: 404 });
  }
}
