"use client";

import { useState, useCallback, useRef } from "react";

export interface ChatMessage {
  id: string;
  role: "USER" | "ASSISTANT" | "SYSTEM" | "TOOL";
  content: string;
  toolCalls?: { name: string; args: unknown; id?: string; result?: unknown }[];
  metadata?: Record<string, unknown>;
  isStreaming?: boolean;
  isInterrupted?: boolean;
  isError?: boolean;
}

interface UseChatReturn {
  messages: ChatMessage[];
  loading: boolean;
  conversationId: string | null;
  knowledgeBaseIds: string[];
  setKnowledgeBaseIds: React.Dispatch<React.SetStateAction<string[]>>;
  sendMessage: (text: string) => Promise<void>;
  stopGeneration: () => void;
  retryLast: () => Promise<void>;
  loadConversation: (convId: string) => Promise<void>;
  setMessages: (msgs: ChatMessage[]) => void;
  setConversationId: (id: string | null) => void;
}

export function useChat(): UseChatReturn {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [knowledgeBaseIds, setKnowledgeBaseIds] = useState<string[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const lastUserMessageRef = useRef<string>("");

  const stopGeneration = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(false);
    setMessages((prev) =>
      prev.map((m) =>
        m.isStreaming ? { ...m, isStreaming: false, isInterrupted: true } : m
      )
    );
  }, []);

  const sendMessage = useCallback(
    async (text: string, isRetry = false) => {
      if (!text.trim() || loading) return;

      if (!isRetry) {
        lastUserMessageRef.current = text.trim();
      }

      // Remove previous interrupted assistant message before retry
      if (isRetry) {
        setMessages((prev) => {
          const lastAssistantIdx = [...prev]
            .reverse()
            .findIndex((m) => m.role === "ASSISTANT");
          if (lastAssistantIdx >= 0) {
            return prev.slice(0, prev.length - 1 - lastAssistantIdx);
          }
          return prev;
        });
      }

      const userMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: "USER",
        content: text.trim(),
      };
      setMessages((prev) => [...prev, userMsg]);
      setLoading(true);

      const assistantMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: "ASSISTANT",
        content: "",
        isStreaming: true,
      };
      setMessages((prev) => [...prev, assistantMsg]);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conversationId,
            message: text.trim(),
            knowledgeBaseIds,
            retry: isRetry,
          }),
          signal: controller.signal,
        });

        if (!response.ok) throw new Error("请求失败");

        const reader = response.body?.getReader();
        if (!reader) throw new Error("无响应流");

        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          let currentEvent = "";
          for (const line of lines) {
            if (line.startsWith("event: ")) {
              currentEvent = line.slice(7);
              continue;
            }
            if (line.startsWith("data: ")) {
              try {
                const data = JSON.parse(line.slice(6));
                processSSEEvent(currentEvent, data, assistantMsg.id);
              } catch {
                // incomplete JSON, continue buffering
              }
            }
          }
        }
      } catch (err: unknown) {
        const errorName = (err as Error).name;
        if (errorName === "AbortError") {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsg.id
                ? { ...m, isStreaming: false, isInterrupted: true }
                : m
            )
          );
        } else {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsg.id
                ? {
                    ...m,
                    content: (err as Error).message || "请求失败，请重试",
                    isStreaming: false,
                    isError: true,
                  }
                : m
            )
          );
        }
      } finally {
        setLoading(false);
        abortRef.current = null;
      }

      function processSSEEvent(
        event: string,
        data: Record<string, unknown>,
        msgId: string
      ) {
        switch (event) {
          case "text_delta":
            setMessages((prev) =>
              prev.map((m) =>
                m.id === msgId
                  ? { ...m, content: m.content + (data.content as string) }
                  : m
              )
            );
            break;
          case "source":
            setMessages((prev) =>
              prev.map((m) =>
                m.id === msgId
                  ? {
                      ...m,
                      metadata: { ...m.metadata, sources: data.chunks, notice: data.notice },
                    }
                  : m
              )
            );
            break;
          case "tool_call":
            setMessages((prev) =>
              prev.map((m) =>
                m.id === msgId
                  ? {
                      ...m,
                      toolCalls: [
                        ...(m.toolCalls || []),
                        { name: data.name as string, args: data.args, id: data.id as string },
                      ],
                    }
                  : m
              )
            );
            break;
          case "tool_result":
            setMessages((prev) =>
              prev.map((m) =>
                m.id === msgId
                  ? {
                      ...m,
                      toolCalls: m.toolCalls?.map((tc) =>
                        tc.id === data.id ? { ...tc, result: data.content } : tc
                      ),
                    }
                  : m
              )
            );
            break;
          // 交互式报告：HTML预览请求
          case "html_preview_request":
            setMessages((prev) =>
              prev.map((m) =>
                m.id === msgId
                  ? {
                      ...m,
                      metadata: {
                        ...m.metadata,
                        htmlPreviewRequest: {
                          title: data.title as string,
                          prompt: data.prompt as string,
                          toolCallId: data.toolCallId as string,
                          knowledgeBaseIds: data.knowledgeBaseIds as string[],
                        },
                      },
                    }
                  : m
              )
            );
            break;
          case "done":
            setConversationId(data.conversationId as string);
            setMessages((prev) =>
              prev.map((m) =>
                m.id === msgId ? { ...m, isStreaming: false } : m
              )
            );
            break;
          case "error":
            setMessages((prev) =>
              prev.map((m) =>
                m.id === msgId
                  ? {
                      ...m,
                      content: data.message as string,
                      isStreaming: false,
                      isError: true,
                    }
                  : m
              )
            );
            break;
        }
      }
    },
    [conversationId, knowledgeBaseIds, loading]
  );

  const retryLast = useCallback(async () => {
    const lastUser = lastUserMessageRef.current;
    if (!lastUser) return;
    await sendMessage(lastUser, true);
  }, [sendMessage]);

  // 从 API 加载历史对话消息
  const loadConversation = useCallback(async (convId: string) => {
    setConversationId(convId);
    setMessages([]);

    try {
      const res = await fetch(`/api/conversations/${convId}`);
      if (!res.ok) throw new Error("加载失败");
      const data = await res.json();

      const loadedMessages: ChatMessage[] = (data.messages || []).map(
        (m: {
          id: string;
          role: "USER" | "ASSISTANT" | "SYSTEM" | "TOOL";
          content: string;
          toolCalls: unknown;
          metadata: Record<string, unknown>;
        }) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          toolCalls: (m.toolCalls as ChatMessage["toolCalls"]) || undefined,
          metadata: (m.metadata as ChatMessage["metadata"]) || undefined,
        })
      );
      setMessages(loadedMessages);

      // 恢复关联的知识库
      if (data.knowledgeBase?.id) {
        setKnowledgeBaseIds([data.knowledgeBase.id]);
      }
    } catch {
      // 加载失败时重置状态
      setConversationId(null);
    }
  }, []);

  return {
    messages,
    loading,
    conversationId,
    knowledgeBaseIds,
    setKnowledgeBaseIds,
    sendMessage: (text: string) => sendMessage(text, false),
    stopGeneration,
    retryLast,
    loadConversation,
    setMessages,
    setConversationId,
  };
}
