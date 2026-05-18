import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// 导出对话为 Markdown 或 JSON 格式
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  const format = req.nextUrl.searchParams.get("format") || "markdown";

  const conv = await prisma.conversation.findFirst({
    where: { id, userId: session.user.id },
    include: { messages: { orderBy: { createdAt: "asc" } } },
  });

  if (!conv) {
    return NextResponse.json({ error: "对话不存在" }, { status: 404 });
  }

  if (format === "markdown") {
    const md = conv.messages
      .map((m) => {
        const role = m.role === "USER" ? "**用户**" : "**CcBox AI**";
        return `${role}\n\n${m.content}\n`;
      })
      .join("\n\n---\n\n");

    const fullMd = `# ${conv.title}\n\n> 导出时间: ${new Date().toISOString()}\n\n---\n\n${md}`;

    return new NextResponse(fullMd, {
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="${encodeURIComponent(conv.title)}.md"`,
      },
    });
  }

  if (format === "json") {
    return NextResponse.json({
      title: conv.title,
      exportedAt: new Date().toISOString(),
      messages: conv.messages.map((m) => ({
        role: m.role,
        content: m.content,
        createdAt: m.createdAt,
      })),
    });
  }

  return NextResponse.json({ error: "不支持的格式" }, { status: 400 });
}
