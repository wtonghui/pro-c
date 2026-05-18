"use client";

import Link from "next/link";
import { FileText, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DocumentStatusBadge } from "./DocumentStatusBadge";

interface DocItem {
  id: string;
  title: string;
  fileName: string | null;
  fileType: string;
  fileSize: number | null;
  status: string;
  createdAt: string;
  _count: { chunks: number };
}

export function DocumentList({
  documents,
  onDelete,
}: {
  documents: DocItem[];
  onDelete: (id: string) => void;
}) {
  if (documents.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <FileText className="w-12 h-12 mx-auto mb-3 opacity-30" />
        <p className="text-sm">暂无文档</p>
        <p className="text-xs mt-1">拖拽文件到上方区域或点击上传</p>
      </div>
    );
  }

  function formatSize(bytes: number | null) {
    if (!bytes) return "—";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  return (
    <div className="rounded-lg border">
      {documents.map((doc) => (
        <div
          key={doc.id}
          className="flex items-center gap-3 px-4 py-3 border-b last:border-b-0 hover:bg-muted/50 transition-colors"
        >
          <FileText className="w-8 h-8 text-brand-purple shrink-0" />
          <Link href={`/documents/${doc.id}`} className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{doc.title}</p>
            <p className="text-xs text-muted-foreground">
              {doc.fileType.toUpperCase()} · {formatSize(doc.fileSize)} · {doc._count.chunks} 分块
            </p>
          </Link>
          <DocumentStatusBadge status={doc.status} />
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onDelete(doc.id)}
            className="shrink-0"
          >
            <Trash2 className="w-4 h-4 text-muted-foreground" />
          </Button>
        </div>
      ))}
    </div>
  );
}
