"use client";

import { useState, useCallback, useEffect } from "react";

// 会话列表项摘要类型
export interface ConversationSummary {
  id: string;
  title: string;
  updatedAt: string;
  knowledgeBase: { id: string; name: string } | null;
  _count: { messages: number };
}

interface UseConversationsReturn {
  conversations: ConversationSummary[];
  loading: boolean;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  refresh: () => Promise<void>;
  rename: (id: string, title: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
}

// 管理会话列表的 CRUD + 搜索 hook
export function useConversations(): UseConversationsReturn {
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/conversations");
      if (res.ok) {
        const data = await res.json();
        setConversations(data);
      }
    } catch {
      // 静默失败，保留旧数据避免UI闪烁
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const rename = useCallback(async (id: string, title: string) => {
    await fetch(`/api/conversations/${id}/rename`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, title } : c))
    );
  }, []);

  const remove = useCallback(async (id: string) => {
    await fetch(`/api/conversations/${id}`, { method: "DELETE" });
    setConversations((prev) => prev.filter((c) => c.id !== id));
  }, []);

  // 客户端搜索过滤
  const filtered = searchQuery
    ? conversations.filter((c) =>
        c.title.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : conversations;

  return {
    conversations: filtered,
    loading,
    searchQuery,
    setSearchQuery,
    refresh,
    rename,
    remove,
  };
}
