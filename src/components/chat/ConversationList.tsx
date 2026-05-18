"use client";

import { useConversations } from "@/hooks/useConversations";
import { ConversationSearch } from "./ConversationSearch";
import { ConversationItem } from "./ConversationItem";
import { Loader2 } from "lucide-react";

interface ConversationListProps {
  activeId: string | null;
  onSelect: (id: string) => void;
}

// 会话历史列表容器 — 包含搜索、列表、重命名、删除功能
export function ConversationList({ activeId, onSelect }: ConversationListProps) {
  const {
    conversations,
    loading,
    searchQuery,
    setSearchQuery,
    rename,
    remove,
  } = useConversations();

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <ConversationSearch value={searchQuery} onChange={setSearchQuery} />

      <div className="flex-1 overflow-y-auto px-0.5 space-y-0.5">
        {loading ? (
          <div className="flex justify-center py-4">
            <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
          </div>
        ) : conversations.length === 0 ? (
          <p className="px-3 py-4 text-xs text-muted-foreground text-center">
            {searchQuery ? "未找到匹配的对话" : "暂无对话记录"}
          </p>
        ) : (
          conversations.map((conv) => (
            <ConversationItem
              key={conv.id}
              conversation={conv}
              active={conv.id === activeId}
              onSelect={onSelect}
              onRename={rename}
              onDelete={remove}
            />
          ))
        )}
      </div>
    </div>
  );
}
