"use client";

import { useEffect, useRef } from "react";
import { MessageBubble } from "./MessageBubble";
import type { ChatMessage } from "@/hooks/useChat";

interface ChatContainerProps {
  messages: ChatMessage[];
  loading: boolean;
  onRetry: () => void;
  conversationId: string | null;
}

export function ChatContainer({ messages, loading, onRetry, conversationId }: ChatContainerProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  if (messages.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center text-center px-4">
        <div>
          <div className="w-16 h-16 rounded-2xl brand-gradient flex items-center justify-center mx-auto mb-4">
            <span className="text-white font-bold text-2xl">O</span>
          </div>
          <h2 className="text-xl font-semibold mb-2">OmniBox AI 助手</h2>
          <p className="text-sm text-muted-foreground max-w-md">
            基于你的知识库文档，我可以回答问题、生成报告、分析内容。
            选择一个知识库或直接开始对话。
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-4">
      {messages.map((msg, idx) => (
        <MessageBubble
          key={msg.id}
          message={msg}
          onRetry={onRetry}
          isLast={idx === messages.length - 1}
          conversationId={conversationId}
        />
      ))}
      <div ref={bottomRef} />
    </div>
  );
}
