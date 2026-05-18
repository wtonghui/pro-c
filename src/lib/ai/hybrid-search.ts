import { generateEmbedding } from "./embeddings";
import { denseSearch, sparseSearch } from "./vectorstore";

interface SearchResult {
  id: string;
  content: string;
  documentId: string;
  chunkIndex: number;
  metadata: any;
  score: number;
  documentTitle: string;
  knowledgeBaseId: string;
}

interface ChunkWithDistance {
  id: string;
  content: string;
  documentId: string;
  chunkIndex: number;
  metadata: any;
  similarity: number;
  documentTitle: string;
  knowledgeBaseId: string;
}

function rrfFusion(
  denseResults: ChunkWithDistance[],
  sparseResults: ChunkWithDistance[],
  k = 60
): Map<string, number> {
  const scores = new Map<string, number>();

  denseResults.forEach((r, idx) => {
    scores.set(r.id, (scores.get(r.id) || 0) + 1 / (k + idx + 1));
  });

  sparseResults.forEach((r, idx) => {
    scores.set(r.id, (scores.get(r.id) || 0) + 1 / (k + idx + 1));
  });

  return scores;
}

export async function hybridSearch(
  query: string,
  knowledgeBaseIds: string[],
  topK = 10
): Promise<SearchResult[]> {
  const queryEmbedding = await generateEmbedding(query);

  const [denseResults, sparseResults] = await Promise.all([
    denseSearch(queryEmbedding, knowledgeBaseIds, 20),
    sparseSearch(query, knowledgeBaseIds, 20),
  ]);

  const fusedScores = rrfFusion(denseResults, sparseResults);

  const allChunks = new Map<string, ChunkWithDistance>();
  for (const r of denseResults) allChunks.set(r.id, r);
  for (const r of sparseResults) allChunks.set(r.id, r);

  const ranked = Array.from(fusedScores.entries())
    .filter(([id]) => allChunks.has(id))
    .map(([id, score]) => ({
      ...allChunks.get(id)!,
      score,
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);

  return ranked;
}
