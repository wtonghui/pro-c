"use client";

import { Wrench, Search, FileText, Calculator, CheckCircle2 } from "lucide-react";

const toolIcons: Record<string, React.ReactNode> = {
  knowledge_search: <Search className="w-3 h-3" />,
  document_generator: <FileText className="w-3 h-3" />,
  calculator: <Calculator className="w-3 h-3" />,
};

const toolLabels: Record<string, string> = {
  knowledge_search: "搜索知识库",
  document_generator: "生成文档",
  calculator: "计算",
};

interface ToolCallCardProps {
  name: string;
  args: unknown;
  result?: unknown;
}

export function ToolCallCard({ name, args, result }: ToolCallCardProps) {
  const label = toolLabels[name] || name;
  const icon = toolIcons[name] || <Wrench className="w-3 h-3" />;
  const argsRecord = args as Record<string, unknown> | undefined;
  const argPreview =
    argsRecord?.query || argsRecord?.title
      ? String(argsRecord.query || argsRecord.title)
      : args
        ? JSON.stringify(args).slice(0, 80)
        : "";

  return (
    <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted/50 border text-xs animate-fade-in">
      <span className="text-brand-purple">{icon}</span>
      <span className="font-medium">{label}</span>
      {argPreview && (
        <span className="text-muted-foreground truncate">· {argPreview}</span>
      )}
      {result !== undefined && (
        <span className="ml-auto text-brand-green">
          <CheckCircle2 className="w-3 h-3" />
        </span>
      )}
    </div>
  );
}
