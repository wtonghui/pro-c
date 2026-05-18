import { tool } from "@langchain/core/tools";
import { z } from "zod";

// 交互式文档生成工具 — 先生成预览提示，由前端发起确认后保存
export const documentGeneratorTool = tool(
  async ({ title, action, knowledgeBaseIds }) => {
    if (action === "preview") {
      const kbContext = knowledgeBaseIds?.length
        ? `基于知识库: ${knowledgeBaseIds.join(", ")}`
        : "";

      const prompt = `请生成一份名为"${title}"的完整HTML报告文档。${kbContext}

要求:
1. 必须是完整的HTML文档，包含<!DOCTYPE html>
2. 所有CSS样式内联在<style>标签中，不依赖任何外部资源
3. 使用品牌色：紫色#9747FF、蓝色#0D99FF
4. 响应式设计，max-width: 800px，居中显示
5. 包含清晰的标题层级、段落、列表、表格等
6. 打印友好的@media print规则
7. 不包含任何JavaScript代码
8. 语言使用中文

只返回HTML代码，不要任何其他文字说明。`;

      // 返回特殊标记 __ccbox_action，让 SSE 处理器识别为 HTML 预览请求
      return JSON.stringify({
        __ccbox_action: "html_preview",
        title,
        prompt,
        knowledgeBaseIds,
      });
    }

    return JSON.stringify({
      status: "unknown_action",
      message: `未知操作: ${action}`,
    });
  },
  {
    name: "document_generator",
    description:
      "生成HTML文档报告。当用户要求\"生成报告\"、\"生成文档\"、\"写一份报告\"时使用。系统将先生成预览，用户确认后保存。action始终为'preview'。",
    schema: z.object({
      title: z.string().describe("文档标题，如'2024年度分析报告'"),
      action: z.enum(["preview"]).describe("操作类型，始终为'preview'"),
      knowledgeBaseIds: z.array(z.string()).optional().describe("关联的知识库ID列表"),
    }),
  }
);
