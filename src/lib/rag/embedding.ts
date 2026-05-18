

import { OllamaEmbeddings } from "@langchain/ollama";

export const ollamaEmbedding = new OllamaEmbeddings({
    model: process.env.OLLAMA_EMBEDDING_MODEL || "qwen3-embedding:0.6b",
    baseUrl: process.env.OLLAMA_BASE_URL || "http://localhost:11434",
});

export async function generateEmbedding(text: string): Promise<number[]> {
    return ollamaEmbedding.embedQuery(text);
}

export async function generateEmbeddings(texts: string[]): Promise<number[][]> {
    return ollamaEmbedding.embedDocuments(texts);
}