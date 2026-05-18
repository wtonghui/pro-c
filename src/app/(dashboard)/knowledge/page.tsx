"use client";

import { useEffect, useState, useCallback } from "react";
import { KnowledgeCard } from "@/components/knowledge/KnowledgeCard";
import { KnowledgeCreateDialog } from "@/components/knowledge/KnowledgeCreateDialog";
import { Skeleton } from "@/components/ui/skeleton";
import { BookOpen } from "lucide-react";

interface KnowledgeBase {
  id: string;
  name: string;
  description: string | null;
  icon: string;
  _count: { documents: number };
  updatedAt: string;
}

export default function KnowledgePage() {
  const [kbs, setKbs] = useState<KnowledgeBase[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchKBs = useCallback(async () => {
    const res = await fetch("/api/knowledge");
    if (res.ok) {
      setKbs(await res.json());
    }
    setLoading(false);
  }, []);

  useEffect(() => { fetchKBs(); }, [fetchKBs]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-32" />
          <Skeleton className="h-10 w-32" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-40 rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">知识库</h1>
          <p className="text-sm text-muted-foreground mt-1">管理你的文档和知识</p>
        </div>
        <KnowledgeCreateDialog onCreated={fetchKBs} />
      </div>

      {kbs.length === 0 ? (
        <div className="text-center py-20">
          <BookOpen className="w-16 h-16 mx-auto mb-4 text-muted-foreground/30" />
          <h3 className="text-lg font-medium mb-1">创建你的第一个知识库</h3>
          <p className="text-sm text-muted-foreground mb-4">
            上传文档构建知识库，AI 助手将基于你的文档回答问题
          </p>
          <KnowledgeCreateDialog onCreated={fetchKBs} />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {kbs.map((kb) => (
            <KnowledgeCard key={kb.id} {...kb} />
          ))}
        </div>
      )}
    </div>
  );
}
