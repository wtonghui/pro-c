import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(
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

  const chunks = await prisma.documentChunk.findMany({
    where: { documentId: id },
    orderBy: { chunkIndex: "asc" },
    select: {
      id: true,
      content: true,
      chunkIndex: true,
      metadata: true,
      createdAt: true,
    },
  });

  return NextResponse.json(chunks);
}
