import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  const knowledgeBases = await prisma.knowledgeBase.findMany({
    where: { userId: session.user.id },
    include: { _count: { select: { documents: true } } },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json(knowledgeBases);
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  const { name, description, icon } = await req.json();

  if (!name || !name.trim()) {
    return NextResponse.json({ error: "知识库名称不能为空" }, { status: 400 });
  }

  const kb = await prisma.knowledgeBase.create({
    data: {
      name: name.trim(),
      description: description || null,
      icon: icon || "book-open",
      userId: session.user.id,
    },
  });

  return NextResponse.json(kb, { status: 201 });
}
