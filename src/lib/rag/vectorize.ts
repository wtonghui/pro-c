import { PrismaVectorStore } from "@langchain/community/vectorstores/prisma";
import { Document } from "@langchain/core/documents";
import { prisma } from "@/lib/prisma";
import { ollamaEmbedding } from "@/lib/rag/embedding";
import { Prisma } from "@/lib/generated/prisma/client";

const vectorStore = PrismaVectorStore.withModel<Record<string, any>>(prisma).create(
  ollamaEmbedding,
  {
    prisma: Prisma,
    tableName: "DocumentChunk",
    vectorColumnName: "embedding",
    columns: {
      id: PrismaVectorStore.IdColumn,
      content: PrismaVectorStore.ContentColumn,
    },
  }
);

export async function batchCreateFileChunks(
  chunks: Document[],
  fileId: string
): Promise<number> {
  const chunkIds = chunks.map(() => crypto.randomUUID());

  await prisma.$transaction(
    chunks.map((chunk, i) =>
      prisma.$executeRawUnsafe(
        `INSERT INTO "DocumentChunk" ("id", "documentId", "content", "embedding", "chunkIndex", "metadata", "createdAt")
         VALUES ($1, $2::text, $3, NULL::vector, $4, $5::jsonb, NOW())`,
        chunkIds[i],
        fileId,
        chunk.pageContent,
        chunk.metadata.chunkIndex ?? i,
        JSON.stringify(chunk.metadata || {})
      )
    )
  );

  const docs = chunks.map((chunk, i) =>
    new Document({
      pageContent: chunk.pageContent,
      metadata: { id: chunkIds[i], ...chunk.metadata },
    })
  );

  await vectorStore.addDocuments(docs);
  return chunks.length;
}
