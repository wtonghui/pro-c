"use client";

import { useState } from "react";
import { FileText, Check, RotateCw, X, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ReportConfirmCardProps {
  title: string;
  toolCallId: string;
  knowledgeBaseIds?: string[];
  conversationId: string | null;
  onResolved: () => void;
}

// 交互式报告确认卡片 — 询问用户是否生成报告，确认后调用agent生成HTML并保存
export function ReportConfirmCard({
  title,
  toolCallId,
  knowledgeBaseIds,
  conversationId,
  onResolved,
}: ReportConfirmCardProps) {
  const [status, setStatus] = useState<"idle" | "generating" | "saving" | "done">("idle");
  const [resultUrl, setResultUrl] = useState<string | null>(null);

  // 确认生成：请求 agent 生成 HTML 报告内容
  async function handleConfirm() {
    setStatus("generating");
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId,
          message: `请根据之前 document_generator 工具调用（ID: ${toolCallId}）生成的 prompt，生成完整的 HTML 报告文档。只输出 HTML 代码，不要任何其他说明。`,
          knowledgeBaseId: knowledgeBaseIds?.[0] || null,
          retry: false,
        }),
      });

      if (!res.ok) throw new Error("请求失败");

      const reader = res.body?.getReader();
      if (!reader) throw new Error("无响应流");

      const decoder = new TextDecoder();
      let buffer = "";
      let fullHtml = "";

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
              if (currentEvent === "text_delta" && data.content) {
                fullHtml += data.content as string;
              }
            } catch {
              // 跳过解析错误
            }
          }
        }
      }

      // HTML 收集完毕，调用保存接口
      if (fullHtml.trim()) {
        setStatus("saving");
        const saveRes = await fetch("/api/agent/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "confirm",
            title,
            html: fullHtml,
            knowledgeBaseId: knowledgeBaseIds?.[0] || null,
            conversationId,
          }),
        });
        const saveData = await saveRes.json();
        if (saveData.previewUrl) {
          setResultUrl(saveData.previewUrl);
        }
      }
      setStatus("done");
    } catch {
      setStatus("idle");
    }
  }

  // 拒绝生成
  function handleReject() {
    onResolved();
  }

  // 已保存状态 — 展示预览链接
  if (status === "done" && resultUrl) {
    return (
      <div className="rounded-lg border bg-muted/30 p-4 animate-fade-in space-y-2">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-brand-green" />
          <p className="text-sm font-medium">报告已生成并保存</p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href={resultUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 text-sm text-brand-purple hover:underline"
          >
            <ExternalLink className="w-3 h-3" />
            预览报告
          </a>
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              navigator.clipboard.writeText(window.location.origin + resultUrl)
            }
          >
            复制链接
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-lg border bg-brand-purple/5 p-4 animate-fade-in space-y-3">
      <div className="flex items-center gap-2">
        <FileText className="w-4 h-4 text-brand-purple" />
        <p className="text-sm font-medium">是否生成报告「{title}」？</p>
      </div>
      <p className="text-xs text-muted-foreground">
        AI 将根据知识库内容生成 HTML 格式的报告文档，确认后可预览和保存。
      </p>
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={handleReject}
          disabled={status === "generating" || status === "saving"}
        >
          <X className="w-3 h-3 mr-1" /> 不需要
        </Button>
        <Button size="sm" onClick={handleConfirm} disabled={status !== "idle"} className="brand-gradient">
          {status === "generating" || status === "saving" ? (
            <>
              <span className="animate-spin mr-1">⏳</span>
              {status === "generating" ? "生成中..." : "保存中..."}
            </>
          ) : (
            <>
              <Check className="w-3 h-3 mr-1" /> 生成报告
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
