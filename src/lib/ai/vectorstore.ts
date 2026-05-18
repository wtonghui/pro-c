import { PrismaVectorStore } from "@langchain/community/vectorstores/prisma";
import { OllamaEmbeddings } from "@langchain/ollama";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/lib/generated/prisma/client";

const embeddings = new OllamaEmbeddings({
  model: process.env.OLLAMA_EMBEDDING_MODEL || "qwen3-embedding:0.6b",
  baseUrl: process.env.OLLAMA_BASE_URL || "http://localhost:11434",
});

const vectorStore = PrismaVectorStore.withModel<Record<string, any>>(prisma).create(
  embeddings,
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

export { vectorStore };

interface VectorSearchResult {
  id: string;
  content: string;
  documentId: string;
  chunkIndex: number;
  metadata: any;
  similarity: number;
  documentTitle: string;
  knowledgeBaseId: string;
}

export async function denseSearch(
  queryEmbedding: number[],
  knowledgeBaseIds: string[],
  limit = 20
): Promise<VectorSearchResult[]> {
  const docIds = await prisma.document.findMany({
    where: { knowledgeBaseId: { in: knowledgeBaseIds }, status: "READY" },
    select: { id: true, title: true, knowledgeBaseId: true },
  });

  if (docIds.length === 0) return [];

  const docMap = new Map(docIds.map((d) => [d.id, d]));

  const results = await vectorStore.similaritySearchVectorWithScore(
    queryEmbedding,
    limit,
    { documentId: { in: docIds.map((d) => d.id) } }
  );

  return results.map(([doc, score]) => ({
    id: (doc.metadata as any).id,
    content: doc.pageContent,
    documentId: (doc.metadata as any).documentId,
    chunkIndex: (doc.metadata as any).chunkIndex,
    metadata: doc.metadata,
    similarity: score,
    documentTitle: docMap.get((doc.metadata as any).documentId)?.title || "",
    knowledgeBaseId: docMap.get((doc.metadata as any).documentId)?.knowledgeBaseId || "",
  }));
}

export async function sparseSearch(
  query: string,
  knowledgeBaseIds: string[],
  limit = 20
): Promise<VectorSearchResult[]> {
  const results = await prisma.$queryRawUnsafe<VectorSearchResult[]>(
    `SELECT
      dc."id",
      dc."content",
      dc."documentId",
      dc."chunkIndex",
      dc."metadata",
      paradedb.score(dc."id") AS similarity,
      d."title" AS "documentTitle",
      d."knowledgeBaseId" AS "knowledgeBaseId"
    FROM "DocumentChunk" dc
    JOIN "Document" d ON dc."documentId" = d."id"
    WHERE d."knowledgeBaseId" = ANY($2::text[])
      AND d.status = 'READY'
      AND dc @@@ $1
    ORDER BY similarity DESC
    LIMIT $3`,
    query,
    knowledgeBaseIds,
    limit
  );

  return results;
}
