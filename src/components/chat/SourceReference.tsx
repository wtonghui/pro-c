"use client";

import { FileText } from "lucide-react";

interface Source {
  documentTitle: string;
  content: string;
  score: number;
}

export function SourceReference({ sources }: { sources: Source[] }) {
  if (!sources || sources.length === 0) return null;

  return (
    <div className="rounded-lg border bg-muted/30 p-3 space-y-2">
      <p className="text-xs font-medium text-muted-foreground">
        引用来源 ({sources.length})
      </p>
      {sources.map((s, i) => (
        <div key={i} className="flex items-start gap-2">
          <FileText className="w-3 h-3 text-brand-purple mt-0.5 shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-medium">{s.documentTitle}</p>
            <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">
              {s.content.slice(0, 150)}...
            </p>
          </div>
          <span className="text-xs text-muted-foreground shrink-0">
            {(s.score * 100).toFixed(0)}%
          </span>
        </div>
      ))}
    </div>
  );
}
