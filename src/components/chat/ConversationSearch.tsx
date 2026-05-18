"use client";

import { Search } from "lucide-react";

interface ConversationSearchProps {
  value: string;
  onChange: (q: string) => void;
}

// 会话搜索输入框
export function ConversationSearch({ value, onChange }: ConversationSearchProps) {
  return (
    <div className="relative px-3 py-2">
      <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="搜索对话..."
        className="w-full rounded-md border border-input bg-background pl-7 pr-2 py-1.5 text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
      />
    </div>
  );
}
