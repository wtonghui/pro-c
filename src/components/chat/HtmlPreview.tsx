"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Eye, Check, RotateCw, X, ExternalLink } from "lucide-react";

export function HtmlPreview({
  html,
  title,
  toolCallId,
  onConfirm,
}: {
  html: string;
  title?: string;
  toolCallId?: string;
  onConfirm?: (action: "confirm" | "reject" | "regenerate") => void;
}) {
  const [showPreview, setShowPreview] = useState(false);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleAction(action: "confirm" | "reject" | "regenerate") {
    if (action === "reject") {
      onConfirm?.("reject");
      return;
    }
    if (action === "regenerate") {
      onConfirm?.("regenerate");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/agent/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "confirm",
          title: title || "文档",
          html,
        }),
      });
      const data = await res.json();
      if (data.previewUrl) {
        setResultUrl(data.previewUrl);
      }
    } catch (err) {
      console.error("保存失败", err);
    }
    setLoading(false);
    onConfirm?.("confirm");
  }

  if (resultUrl) {
    return (
      <div className="rounded-lg border bg-muted/30 p-4 animate-fade-in">
        <p className="text-sm font-medium mb-2">文档已保存</p>
        <div className="flex items-center gap-2">
          <a
            href={resultUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 text-sm text-brand-purple hover:underline"
          >
            <ExternalLink className="w-3 h-3" />
            预览文档
          </a>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigator.clipboard.writeText(window.location.origin + resultUrl)}
          >
            复制链接
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-lg border animate-fade-in overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2 bg-muted/50 border-b">
        <span className="text-xs font-medium">{title || "HTML 文档预览"}</span>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setShowPreview(!showPreview)}
        >
          <Eye className="w-3 h-3 mr-1" />
          {showPreview ? "收起" : "预览"}
        </Button>
      </div>
      {showPreview && (
        <div className="p-2 bg-white">
          <iframe
            srcDoc={html}
            sandbox="allow-scripts"
            className="w-full h-96 border rounded"
            title="文档预览"
          />
        </div>
      )}
      <div className="flex items-center justify-end gap-2 px-4 py-2 bg-muted/50 border-t">
        <Button variant="ghost" size="sm" onClick={() => handleAction("reject")}>
          <X className="w-3 h-3 mr-1" /> 放弃
        </Button>
        <Button variant="outline" size="sm" onClick={() => handleAction("regenerate")}>
          <RotateCw className="w-3 h-3 mr-1" /> 重新生成
        </Button>
        <Button size="sm" onClick={() => handleAction("confirm")} disabled={loading} className="brand-gradient">
          <Check className="w-3 h-3 mr-1" /> 确认保存
        </Button>
      </div>
    </div>
  );
}
