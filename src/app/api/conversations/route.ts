import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  const conversations = await prisma.conversation.findMany({
    where: { userId: session.user.id },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      title: true,
      updatedAt: true,
      knowledgeBase: { select: { id: true, name: true } },
      _count: { select: { messages: true } },
    },
    take: 50,
  });

  return NextResponse.json(conversations);
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  const { title, knowledgeBaseId } = await req.json();

  const conv = await prisma.conversation.create({
    data: {
      title: title || "新对话",
      userId: session.user.id,
      knowledgeBaseId: knowledgeBaseId || null,
    },
  });

  return NextResponse.json(conv, { status: 201 });
}
