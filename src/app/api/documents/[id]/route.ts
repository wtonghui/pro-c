import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { minioClient, BUCKET_NAME } from "@/lib/minio";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  const document = await prisma.document.findUnique({
    where: { id },
    include: {
      knowledgeBase: { select: { userId: true } },
      _count: { select: { chunks: true } },
    },
  });

  if (!document || document.knowledgeBase.userId !== session.user.id) {
    return NextResponse.json({ error: "文档不存在" }, { status: 404 });
  }

  const { knowledgeBase, ...doc } = document;
  return NextResponse.json(doc);
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  const doc = await prisma.document.findUnique({
    where: { id },
    include: { knowledgeBase: { select: { userId: true } } },
  });

  if (!doc || doc.knowledgeBase.userId !== session.user.id) {
    return NextResponse.json({ error: "文档不存在" }, { status: 404 });
  }

  try {
    await minioClient.removeObject(BUCKET_NAME, doc.fileUrl);
  } catch { /* object may not exist */ }

  await prisma.document.delete({ where: { id } });

  return NextResponse.json({ success: true });
}
