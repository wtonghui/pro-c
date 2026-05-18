"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { DocumentUpload } from "@/components/knowledge/DocumentUpload";
import { DocumentList } from "@/components/knowledge/DocumentList";
import { SearchBar } from "@/components/knowledge/SearchBar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, Settings } from "lucide-react";

interface KBDetail {
  id: string;
  name: string;
  description: string | null;
  documents: {
    id: string;
    title: string;
    fileName: string | null;
    fileType: string;
    fileSize: number | null;
    status: string;
    createdAt: string;
    _count: { chunks: number };
  }[];
}

export default function KnowledgeDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  const [kb, setKb] = useState<KBDetail | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchKB = useCallback(async () => {
    const res = await fetch(`/api/knowledge/${id}`);
    if (res.ok) setKb(await res.json());
    setLoading(false);
  }, [id]);

  useEffect(() => { fetchKB(); }, [fetchKB]);

  async function handleDeleteDoc(docId: string) {
    const res = await fetch(`/api/documents/${docId}`, { method: "DELETE" });
    if (res.ok) fetchKB();
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40 rounded-lg" />
        <Skeleton className="h-60 rounded-lg" />
      </div>
    );
  }

  if (!kb) {
    return <div className="text-center py-20 text-muted-foreground">知识库不存在</div>;
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => router.back()}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold">{kb.name}</h1>
          {kb.description && (
            <p className="text-sm text-muted-foreground mt-1">{kb.description}</p>
          )}
        </div>
        <SearchBar knowledgeBaseId={kb.id} />
      </div>

      <DocumentUpload knowledgeBaseId={kb.id} />
      <DocumentList documents={kb.documents} onDelete={handleDeleteDoc} />
    </div>
  );
}
