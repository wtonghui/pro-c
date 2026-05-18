"use client";

import { Sparkles } from "lucide-react";

// 根据是否关联知识库展示不同的默认问题
const defaultQuestions = [
  "帮我总结知识库的核心内容",
  "最近添加了哪些文档？",
  "知识库中有哪些关键数据？",
  "用一个表格整理知识库的重点信息",
];

interface SuggestedQuestionsProps {
  knowledgeBaseId: string | null;
  onSelect: (question: string) => void;
}

// 聊天欢迎页 — 展示建议问题引导用户快速开始
export function SuggestedQuestions({
  knowledgeBaseId,
  onSelect,
}: SuggestedQuestionsProps) {
  return (
    <div className="px-4 py-10 max-w-2xl mx-auto w-full flex-1 flex flex-col justify-center">
      <div className="text-center mb-6">
        <div className="w-12 h-12 rounded-xl brand-gradient flex items-center justify-center mx-auto mb-3">
          <Sparkles className="w-6 h-6 text-white" />
        </div>
        <h2 className="text-lg font-semibold mb-1">今天需要什么帮助？</h2>
        <p className="text-xs text-muted-foreground">
          {knowledgeBaseId
            ? "已关联知识库，AI 将从你的文档中查找信息来回答"
            : "关联一个知识库以获取基于文档的上下文回答"}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {defaultQuestions.map((q, i) => (
          <button
            key={i}
            onClick={() => onSelect(q)}
            className="text-left px-3 py-2.5 rounded-lg border bg-muted/30 hover:bg-muted/50 hover:border-brand-purple/30 transition-colors text-xs leading-relaxed"
          >
            {q}
          </button>
        ))}
      </div>
    </div>
  );
}
