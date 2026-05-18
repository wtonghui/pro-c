"use client";

import { useState } from "react";
import { MessageSquare, MoreHorizontal, Pencil, Trash2, Check, X, Download } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ConversationSummary } from "@/hooks/useConversations";

interface ConversationItemProps {
  conversation: ConversationSummary;
  active: boolean;
  onSelect: (id: string) => void;
  onRename: (id: string, title: string) => void;
  onDelete: (id: string) => void;
}

// 单个会话列表项 — 支持重命名、删除、导出操作
export function ConversationItem({
  conversation,
  active,
  onSelect,
  onRename,
  onDelete,
}: ConversationItemProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(conversation.title);

  function handleRename() {
    if (editTitle.trim()) {
      onRename(conversation.id, editTitle.trim());
    }
    setEditing(false);
    setMenuOpen(false);
  }

  return (
    <div
      className={cn(
        "group flex items-center gap-2 px-3 py-2 rounded-md cursor-pointer text-sm transition-colors mx-1",
        active
          ? "bg-sidebar-accent text-sidebar-accent-foreground"
          : "hover:bg-muted text-sidebar-foreground"
      )}
      onClick={() => onSelect(conversation.id)}
    >
      <MessageSquare className="w-3.5 h-3.5 shrink-0 text-muted-foreground" />

      {editing ? (
        <div className="flex-1 flex items-center gap-1 min-w-0">
          <input
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleRename();
              if (e.key === "Escape") setEditing(false);
            }}
            className="flex-1 bg-background border border-input rounded px-1 py-0.5 text-xs min-w-0"
            autoFocus
            onClick={(e) => e.stopPropagation()}
          />
          <button onClick={handleRename} className="shrink-0">
            <Check className="w-3 h-3 text-brand-green" />
          </button>
          <button onClick={() => setEditing(false)} className="shrink-0">
            <X className="w-3 h-3 text-muted-foreground" />
          </button>
        </div>
      ) : (
        <>
          <span className="flex-1 truncate text-xs">{conversation.title}</span>
          <span className="text-[10px] text-muted-foreground shrink-0">
            {conversation._count.messages}
          </span>
        </>
      )}

      {/* 操作菜单（hover 时显示） */}
      {!editing && (
        <div className="relative shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen(!menuOpen);
            }}
            className="p-0.5 rounded hover:bg-muted-foreground/10"
          >
            <MoreHorizontal className="w-3 h-3" />
          </button>
          {menuOpen && (
            <div className="absolute right-0 top-full mt-1 bg-popover border rounded-md shadow-md py-1 z-50 w-32">
              <button
                className="flex items-center gap-2 w-full px-3 py-1.5 text-xs hover:bg-muted"
                onClick={(e) => {
                  e.stopPropagation();
                  setEditing(true);
                  setMenuOpen(false);
                }}
              >
                <Pencil className="w-3 h-3" /> 重命名
              </button>
              <a
                href={`/api/conversations/${conversation.id}/export?format=markdown`}
                className="flex items-center gap-2 w-full px-3 py-1.5 text-xs hover:bg-muted"
                onClick={(e) => e.stopPropagation()}
              >
                <Download className="w-3 h-3" /> 导出
              </a>
              <button
                className="flex items-center gap-2 w-full px-3 py-1.5 text-xs hover:bg-destructive/10 text-destructive"
                onClick={(e) => {
                  e.stopPropagation();
                  if (confirm("确定删除此对话？此操作不可恢复。")) {
                    onDelete(conversation.id);
                  }
                  setMenuOpen(false);
                }}
              >
                <Trash2 className="w-3 h-3" /> 删除
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
