import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// 重命名会话
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  const { title } = await req.json();
  if (!title || !title.trim()) {
    return NextResponse.json({ error: "标题不能为空" }, { status: 400 });
  }

  // 确保只能重命名自己的会话
  await prisma.conversation.updateMany({
    where: { id, userId: session.user.id },
    data: { title: title.trim() },
  });

  return NextResponse.json({ success: true });
}
