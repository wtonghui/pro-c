import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// 更新消息反馈（赞/踩）
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  const { feedback } = await req.json();
  // 允许清除反馈（feedback 为 null）
  if (feedback !== null && !["THUMBS_UP", "THUMBS_DOWN"].includes(feedback)) {
    return NextResponse.json({ error: "无效的反馈类型" }, { status: 400 });
  }

  // 通过 conversation 关联验证消息归属
  const msg = await prisma.message.findFirst({
    where: {
      id,
      conversation: { userId: session.user.id },
    },
    select: { id: true },
  });

  if (!msg) {
    return NextResponse.json({ error: "消息不存在" }, { status: 404 });
  }

  await prisma.message.update({
    where: { id },
    data: { feedback },
  });

  return NextResponse.json({ success: true });
}
