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

  const kb = await prisma.knowledgeBase.findUnique({
    where: { id, userId: session.user.id },
    include: {
      documents: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          title: true,
          fileName: true,
          fileType: true,
          fileSize: true,
          status: true,
          createdAt: true,
          _count: { select: { chunks: true } },
        },
      },
    },
  });

  if (!kb) {
    return NextResponse.json({ error: "知识库不存在" }, { status: 404 });
  }

  return NextResponse.json(kb);
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  const { name, description, icon } = await req.json();

  const kb = await prisma.knowledgeBase.update({
    where: { id, userId: session.user.id },
    data: { name, description, icon },
  });

  return NextResponse.json(kb);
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

  await prisma.knowledgeBase.delete({
    where: { id, userId: session.user.id },
  });

  return NextResponse.json({ success: true });
}
