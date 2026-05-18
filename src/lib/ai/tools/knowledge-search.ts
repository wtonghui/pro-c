import { tool } from "@langchain/core/tools";
import { RunnableConfig } from "@langchain/core/runnables";
import { z } from "zod";
import { hybridSearch } from "@/lib/ai/hybrid-search";

export const knowledgeSearchTool = tool(
  async ({ query, knowledgeBaseIds }, config?: RunnableConfig) => {
    // Resolve knowledge base IDs: prefer args, fallback to configurable
    let kbIds = knowledgeBaseIds;
    if (!kbIds || kbIds.length === 0) {
      const cfgKbId = (config?.configurable as Record<string, unknown> | undefined)
        ?.knowledgeBaseId as string | undefined;
      kbIds = cfgKbId ? [cfgKbId] : [];
    }

    if (kbIds.length === 0) {
      return "未指定知识库，无法搜索。请先关联知识库。";
    }

    const results = await hybridSearch(query, kbIds, 5);

    if (results.length === 0) {
      return "未找到相关文档内容。";
    }

    return results
      .map(
        (r, i) =>
          `[来源 ${i + 1}] 文档: ${r.documentTitle}（相关度: ${(r.score * 100).toFixed(0)}%）\n${r.content}`
      )
      .join("\n\n");
  },
  {
    name: "knowledge_search",
    description:
      "搜索知识库中的文档内容。当用户询问需要从知识库中查找信息的问题时使用。knowledgeBaseIds 参数会自动从当前关联的知识库获取，通常无需手动指定。",
    schema: z.object({
      query: z.string().describe("搜索查询文本"),
      knowledgeBaseIds: z
        .array(z.string())
        .optional()
        .describe("要搜索的知识库ID列表，留空则自动使用当前关联的知识库"),
    }),
  }
);
