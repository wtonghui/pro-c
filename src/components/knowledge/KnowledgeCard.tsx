"use client";

import Link from "next/link";
import { BookOpen, FileText } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface KnowledgeCardProps {
  id: string;
  name: string;
  description: string | null;
  icon: string;
  _count: { documents: number };
  updatedAt: string;
}

export function KnowledgeCard({ id, name, description, _count }: KnowledgeCardProps) {
  return (
    <Link href={`/knowledge/${id}`}>
      <Card className="hover:shadow-md transition-shadow cursor-pointer h-full border-0 shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-brand-purple/10 flex items-center justify-center">
              <BookOpen className="w-5 h-5 text-brand-purple" />
            </div>
            <CardTitle className="text-lg">{name}</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          {description && (
            <p className="text-sm text-muted-foreground line-clamp-2 mb-3">
              {description}
            </p>
          )}
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <FileText className="w-3 h-3" />
            <span>{_count.documents} 个文档</span>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
