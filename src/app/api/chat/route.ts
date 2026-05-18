import { NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getGraph } from "@/lib/ai/agent";
import { HumanMessage, AIMessage, AIMessageChunk } from "@langchain/core/messages";

// 从 AIMessage.content 提取文本：兼容字符串和 ContentBlock[] 两种格式
function extractTextContent(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .filter(
        (block): block is { type: "text"; text: string } =>
          typeof block === "object" &&
          block !== null &&
          "type" in block &&
          (block as Record<string, unknown>).type === "text" &&
          "text" in block
      )
      .map((block) => block.text)
      .join("");
  }
  return "";
}

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { conversationId, message, knowledgeBaseIds, retry } = await req.json();

  if (!message || !message.trim()) {
    return new Response("Missing message", { status: 400 });
  }

  const kbIds: string[] = Array.isArray(knowledgeBaseIds) ? knowledgeBaseIds : [];

  let threadId = conversationId;

  if (!threadId) {
    const conv = await prisma.conversation.create({
      data: {
        title: message.slice(0, 50) + (message.length > 50 ? "..." : ""),
        userId: session.user.id,
        knowledgeBaseId: kbIds[0] || null,
      },
    });
    threadId = conv.id;
  }

  if (!retry) {
    await prisma.message.create({
      data: {
        conversationId: threadId,
        role: "USER",
        content: message.trim(),
      },
    });
  }

  const signal = req.signal;
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        if (signal.aborted) return;
        controller.enqueue(
          encoder.encode(
            `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`
          )
        );
      };

      try {
        const graph = await getGraph();

        const streamResult = await graph.stream(
          { messages: [new HumanMessage(message.trim())] },
          {
            configurable: {
              thread_id: threadId,
              knowledgeBaseIds: kbIds,
            },
            streamMode: "messages" as const,
            signal,
          }
        );

        let fullContent = "";
        const collectedToolCalls: {
          name: string;
          args: unknown;
          id: string;
          result?: unknown;
        }[] = [];
        const collectedMetadata: Record<string, unknown> = {};
        // 累积 tool_call 增量块：按 index 分组
        const tcAccum: Map<
          number,
          { name: string; args: string; id: string }
        > = new Map();

        for await (const chunk of streamResult) {
          if (signal.aborted) break;

          const [msg, metadata] = chunk as [unknown, { langgraph_node?: string }];

          if (AIMessage.isInstance(msg)) {
            const aiMsg = msg as AIMessageChunk;

            // 逐 token 发送文本增量
            if (aiMsg.content) {
              const text = extractTextContent(aiMsg.content);
              if (text) {
                fullContent += text;
                send("text_delta", { content: text });
              }
            }

            // 处理 tool_call 增量块 → 累积后发送
            const chunks = (aiMsg as unknown as { tool_call_chunks?: Array<{
              index: number;
              name?: string;
              args?: string;
              id?: string;
            }> }).tool_call_chunks;

            if (chunks?.length) {
              for (const ch of chunks) {
                const entry = tcAccum.get(ch.index) || {
                  name: "",
                  args: "",
                  id: "",
                };
                if (ch.name) entry.name += ch.name;
                if (ch.args) entry.args += ch.args;
                if (ch.id) entry.id += ch.id;
                tcAccum.set(ch.index, entry);
              }

              // 检查是否有已完整的 tool_call（有 name + id）
              for (const [, entry] of tcAccum) {
                if (entry.name && entry.id) {
                  const alreadySent = collectedToolCalls.some(
                    (t) => t.id === entry.id
                  );
                  if (!alreadySent) {
                    let parsedArgs: unknown = entry.args;
                    try {
                      parsedArgs = JSON.parse(entry.args);
                    } catch { /* 参数尚未完整，等待更多块 */ }
                    const tcData = {
                      name: entry.name,
                      args: parsedArgs,
                      id: entry.id,
                    };
                    collectedToolCalls.push(tcData);
                    send("tool_call", tcData);
                  }
                }
              }
            }
          } else {
            const msgAny = msg as Record<string, unknown>;
            if ("tool_call_id" in msgAny) {
              // ToolMessage —— 工具执行结果
              const toolResult = msgAny.content;
              const toolResultStr =
                typeof toolResult === "string"
                  ? toolResult
                  : JSON.stringify(toolResult);

              const tc = collectedToolCalls.find(
                (t) => t.id === msgAny.tool_call_id
              );
              if (tc) {
                tc.result = toolResult;
              }

              if (toolResultStr.includes("[来源")) {
                collectedMetadata.sources = toolResultStr;
                send("source", { raw: toolResultStr });
              }

              if (typeof toolResult === "string") {
                try {
                  const parsed = JSON.parse(toolResult);
                  if (parsed.__ccbox_action === "html_preview") {
                    const previewData = {
                      title: parsed.title,
                      prompt: parsed.prompt,
                      toolCallId: msgAny.tool_call_id,
                      knowledgeBaseIds: parsed.knowledgeBaseIds,
                    };
                    collectedMetadata.htmlPreviewRequest = previewData;
                    send("html_preview_request", previewData);
                  }
                } catch {
                  // 非JSON字符串，跳过
                }
              }

              send("tool_result", {
                id: msgAny.tool_call_id,
                content: toolResult,
              });
            }
          }
        }

        // 即使流被中断或正常结束，都保存已收集的内容
        if (fullContent) {
          await prisma.message.create({
            data: {
              conversationId: threadId,
              role: "ASSISTANT",
              content: fullContent,
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              toolCalls: (collectedToolCalls.length > 0
                ? collectedToolCalls
                : undefined) as any,
              metadata: {
                ...collectedMetadata,
                ...(kbIds.length > 0
                  ? { hasKnowledgeSearch: true }
                  : {}),
              },
            },
          });
        }

        send("done", { conversationId: threadId });
      } catch (err: unknown) {
        if (signal.aborted) {
          send("done", { conversationId: threadId, interrupted: true });
        } else {
          send("error", {
            message:
              err instanceof Error ? err.message : "未知错误",
          });
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
