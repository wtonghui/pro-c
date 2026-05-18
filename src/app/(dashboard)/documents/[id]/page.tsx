"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { DocumentStatusBadge } from "@/components/knowledge/DocumentStatusBadge";
import { ArrowLeft, FileText } from "lucide-react";

interface DocDetail {
  id: string;
  title: string;
  fileName: string | null;
  fileType: string;
  fileSize: number | null;
  status: string;
  errorMessage: string | null;
  content: string | null;
  createdAt: string;
  _count: { chunks: number };
}

interface Chunk {
  id: string;
  content: string;
  chunkIndex: number;
  metadata: any;
}

export default function DocumentDetailPage() {
  const params = useParams();
  const router = useRouter();
  const [doc, setDoc] = useState<DocDetail | null>(null);
  const [chunks, setChunks] = useState<Chunk[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const [docRes, chunksRes] = await Promise.all([
        fetch(`/api/documents/${params.id}`),
        fetch(`/api/documents/${params.id}/chunks`),
      ]);
      if (docRes.ok) setDoc(await docRes.json());
      if (chunksRes.ok) setChunks(await chunksRes.json());
      setLoading(false);
    }
    load();
  }, [params.id]);

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-40 rounded-lg" />
      </div>
    );
  }

  if (!doc) {
    return <div className="text-center py-20 text-muted-foreground">文档不存在</div>;
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <Button variant="ghost" size="icon" onClick={() => router.back()}>
        <ArrowLeft className="w-5 h-5" />
      </Button>

      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold">{doc.title}</h1>
          <div className="flex items-center gap-2 mt-2">
            <DocumentStatusBadge status={doc.status} />
            <Badge variant="outline">{doc.fileType.toUpperCase()}</Badge>
            <span className="text-sm text-muted-foreground">{doc._count.chunks} 分块</span>
          </div>
          {doc.errorMessage && (
            <p className="text-sm text-destructive mt-2">{doc.errorMessage}</p>
          )}
        </div>
      </div>

      {chunks.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-lg font-semibold">文档分块</h2>
          {chunks.map((chunk) => (
            <div key={chunk.id} className="rounded-lg border p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-muted-foreground">
                  分块 #{chunk.chunkIndex + 1}
                </span>
                {chunk.metadata?.loc && (
                  <span className="text-xs text-muted-foreground">
                    {JSON.stringify(chunk.metadata.loc)}
                  </span>
                )}
              </div>
              <p className="text-sm leading-relaxed whitespace-pre-wrap line-clamp-6">
                {chunk.content}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
