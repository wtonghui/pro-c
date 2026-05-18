"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";

export function SearchBar({ knowledgeBaseId }: { knowledgeBaseId: string }) {
  const [query, setQuery] = useState("");

  return (
    <div className="relative w-64">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
      <Input
        className="pl-9"
        placeholder="搜索知识库..."
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={async (e) => {
          if (e.key === "Enter" && query.trim()) {
            // Will integrate with Phase 4 search API
            window.location.href = `/assistant?q=${encodeURIComponent(query)}&kb=${knowledgeBaseId}`;
          }
        }}
      />
    </div>
  );
}
