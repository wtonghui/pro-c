"use client";

import { useState } from "react";
import { Copy, ThumbsUp, ThumbsDown, Check } from "lucide-react";
import { cn } from "@/lib/utils";

interface MessageActionsProps {
  messageId: string;
  content: string;
  feedback?: string;
}

// 消息操作按钮 — 复制内容、赞/踩反馈
export function MessageActions({
  messageId,
  content,
  feedback: initialFeedback,
}: MessageActionsProps) {
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<string | undefined>(initialFeedback);

  // 复制到剪贴板
  async function handleCopy() {
    await navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  // 发送反馈
  async function handleFeedback(type: "THUMBS_UP" | "THUMBS_DOWN") {
    // 再次点击相同反馈则取消
    const newFeedback = feedback === type ? undefined : type;
    setFeedback(newFeedback);

    try {
      await fetch(`/api/messages/${messageId}/feedback`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ feedback: newFeedback ?? null }),
      });
    } catch {
      // 失败时回滚
      setFeedback(feedback);
    }
  }

  return (
    <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity mt-0.5">
      <button
        onClick={handleCopy}
        className="p-1 rounded hover:bg-muted transition-colors"
        title="复制回复内容"
      >
        {copied ? (
          <Check className="w-3 h-3 text-brand-green" />
        ) : (
          <Copy className="w-3 h-3 text-muted-foreground" />
        )}
      </button>
      <button
        onClick={() => handleFeedback("THUMBS_UP")}
        className={cn(
          "p-1 rounded hover:bg-muted transition-colors",
          feedback === "THUMBS_UP" && "text-brand-green"
        )}
        title="回答有帮助"
      >
        <ThumbsUp className="w-3 h-3" />
      </button>
      <button
        onClick={() => handleFeedback("THUMBS_DOWN")}
        className={cn(
          "p-1 rounded hover:bg-muted transition-colors",
          feedback === "THUMBS_DOWN" && "text-destructive"
        )}
        title="回答无帮助"
      >
        <ThumbsDown className="w-3 h-3" />
      </button>
    </div>
  );
}
