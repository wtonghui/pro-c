import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { minioClient, BUCKET_NAME, ensureBucket } from "@/lib/minio";
import { enqueueFileEmbedding } from "@/lib/rag/queue";
import { v4 as uuid } from "uuid";

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  await ensureBucket();

  const formData = await req.formData();
  const file = formData.get("file") as File;
  const knowledgeBaseId = formData.get("knowledgeBaseId") as string;

  if (!file || !knowledgeBaseId) {
    return NextResponse.json({ error: "缺少文件或知识库ID" }, { status: 400 });
  }

  const kb = await prisma.knowledgeBase.findUnique({
    where: { id: knowledgeBaseId, userId: session.user.id },
  });
  if (!kb) {
    return NextResponse.json({ error: "知识库不存在" }, { status: 404 });
  }

  const docId = uuid();
  const ext = file.name.split(".").pop() || "bin";
  const objectPath = `raw/${session.user.id}/${docId}/${file.name}`;

  const buffer = Buffer.from(await file.arrayBuffer());
  await minioClient.putObject(BUCKET_NAME, objectPath, buffer, file.size, {
    "Content-Type": file.type || "application/octet-stream",
  });

  const document = await prisma.document.create({
    data: {
      id: docId,
      title: file.name,
      fileName: file.name,
      fileUrl: objectPath,
      fileType: ext.toLowerCase(),
      fileSize: file.size,
      knowledgeBaseId,
      status: "PENDING",
    },
  });

  const jobId = await enqueueFileEmbedding(docId, session.user.id);

  return NextResponse.json({ document, jobId }, { status: 201 });
}
