"use client";

import React from "react";
import ReactMarkdown from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import { Bot, Loader2 } from "lucide-react";
import { ToolCallCard } from "./ToolCallCard";
import { SourceReference } from "./SourceReference";
import { HtmlPreview } from "./HtmlPreview";
import { ReportConfirmCard } from "./ReportConfirmCard";
import { MessageActions } from "./MessageActions";
import type { ChatMessage } from "@/hooks/useChat";

interface MessageBubbleProps {
  message: ChatMessage;
  onRetry?: () => void;
  isLast?: boolean;
  conversationId?: string | null;
}

export function MessageBubble({ message, onRetry, isLast, conversationId }: MessageBubbleProps) {
  const isUser = message.role === "USER";

  if (isUser) {
    return (
      <div className="flex justify-end animate-slide-up">
        <div className="max-w-[80%] rounded-2xl rounded-br-md bg-primary text-primary-foreground px-4 py-3">
          <p className="text-sm whitespace-pre-wrap">{message.content}</p>
        </div>
      </div>
    );
  }

  const sourcesRaw = message.metadata?.sources as Array<{ documentTitle: string; content: string; score: number }> | undefined;
  const hasSources = Array.isArray(sourcesRaw) && sourcesRaw.length > 0;
  const sourceNotice = (message.metadata?.notice as string | undefined) ?? undefined;
  const showInterrupted = message.isInterrupted === true;
  const showError = message.isError === true;

  const interruptedBlock: React.ReactNode = showInterrupted ? (
    <p className="text-sm text-yellow-600 dark:text-yellow-400">已中断</p>
  ) : null;

  const errorBlock: React.ReactNode = showError ? (
    <p className="text-sm text-destructive">
      {typeof message.content === "string" ? message.content : "发生错误"}
    </p>
  ) : null;

  const sourceNoticeBlock: React.ReactNode = sourceNotice && !hasSources ? (
    <p className="text-xs text-muted-foreground italic">{sourceNotice}</p>
  ) : null;

  const sourceRefBlock: React.ReactNode = hasSources ? (
    <SourceReference sources={sourcesRaw!} />
  ) : null;

  const htmlPreview = message.metadata?.htmlPreview as string | undefined;
  const htmlPreviewBlock: React.ReactNode = htmlPreview ? (
    <HtmlPreview
      html={htmlPreview}
      title={(message.metadata?.previewTitle as string) ?? "文档预览"}
      toolCallId={(message.metadata?.toolCallId as string) ?? ""}
    />
  ) : null;

  // 交互式报告：html_preview_request 触发确认卡片
  const htmlPreviewRequest = message.metadata?.htmlPreviewRequest as
    | { title: string; toolCallId: string; knowledgeBaseIds?: string[] }
    | undefined;

  const reportConfirmBlock: React.ReactNode = htmlPreviewRequest ? (
    <ReportConfirmCard
      title={htmlPreviewRequest.title}
      toolCallId={htmlPreviewRequest.toolCallId}
      knowledgeBaseIds={htmlPreviewRequest.knowledgeBaseIds}
      conversationId={conversationId ?? null}
      onResolved={() => {
        // 标记已处理，清除预览请求状态
      }}
    />
  ) : null;

  // 消息操作（复制、反馈）— 仅对非流式消息且非用户消息展示
  const showActions = !message.isStreaming && !message.isError && message.content;
  const messageActionsBlock: React.ReactNode = showActions ? (
    <MessageActions
      messageId={message.id}
      content={message.content}
    />
  ) : null;

  return (
    <div className="flex gap-3 animate-slide-up group">
      <div className="w-8 h-8 rounded-full bg-brand-purple/10 flex items-center justify-center shrink-0">
        <Bot className="w-4 h-4 text-brand-purple" />
      </div>
      <div className="flex-1 min-w-0 space-y-2">
        {message.toolCalls?.map((tc, i) => (
          <ToolCallCard key={i} name={tc.name} args={tc.args} result={tc.result} />
        ))}

        {message.isStreaming && !message.content && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>思考中...</span>
          </div>
        )}

        {message.content && (
          <div className="text-sm leading-relaxed prose prose-sm dark:prose-invert max-w-none">
            <ReactMarkdown rehypePlugins={[rehypeHighlight]}>
              {message.content}
            </ReactMarkdown>
          </div>
        )}

        {interruptedBlock}
        {errorBlock}
        {sourceNoticeBlock}
        {sourceRefBlock}
        {htmlPreviewBlock}
        {reportConfirmBlock}
        {messageActionsBlock}
      </div>
    </div>
  );
}
