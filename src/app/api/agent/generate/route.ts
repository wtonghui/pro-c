import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { minioClient, BUCKET_NAME, ensureBucket } from "@/lib/minio";
import { v4 as uuid } from "uuid";
import crypto from "crypto";

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  const { action, title, html, knowledgeBaseId, conversationId } = await req.json();

  if (action === "confirm") {
    if (!title || !html) {
      return NextResponse.json({ error: "缺少标题或HTML内容" }, { status: 400 });
    }

    await ensureBucket();

    const docId = uuid();
    const dateStr = new Date().toISOString().split("T")[0];
    const objectPath = `generated/${session.user.id}/${dateStr}/${docId}.html`;

    await minioClient.putObject(
      BUCKET_NAME,
      objectPath,
      Buffer.from(html, "utf-8"),
      html.length,
      { "Content-Type": "text/html; charset=utf-8" }
    );

    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await prisma.$executeRaw`
      INSERT INTO "FileToken" ("id", "token", "objectPath", "userId", "expiresAt", "createdAt")
      VALUES (${crypto.randomUUID()}, ${token}, ${objectPath}, ${session.user.id}, ${expiresAt}, NOW())
    `;

    const previewUrl = `/api/files/${token}`;

    if (knowledgeBaseId) {
      await prisma.document.create({
        data: {
          id: docId,
          title: `${title}.html`,
          fileName: `${title}.html`,
          fileUrl: objectPath,
          fileType: "html",
          content: html,
          status: "READY",
          knowledgeBaseId,
          metadata: { generated: true, conversationId },
        },
      });
    }

    return NextResponse.json({
      success: true,
      previewUrl,
      objectPath,
      documentId: knowledgeBaseId ? docId : null,
    });
  }

  if (action === "reject") {
    return NextResponse.json({ success: true, message: "已取消" });
  }

  if (action === "regenerate") {
    return NextResponse.json({
      success: true,
      message: "请重新发起文档生成请求",
    });
  }

  return NextResponse.json({ error: "未知操作" }, { status: 400 });
}
