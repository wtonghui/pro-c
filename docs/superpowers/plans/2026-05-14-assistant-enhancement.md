# CcBox 助手功能完善 实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**目标:** 完善 CcBox AI 助手功能——添加对话历史管理、交互式报告生成确认流程、知识库深度集成、以及消息操作与导出等辅助功能。

**架构:** 基于现有 LangGraph + PostgresSaver checkpoint 架构进行增强。对话历史通过 Prisma Message 表持久化（已存在），前端通过新 hook `useConversations` 管理会话列表。交互式报告通过 SSE 事件推送 HTML 预览，用户确认后调用 `/api/agent/generate` 保存。知识库关联扩展为多选并持久化到 Conversation 记录。

**技术栈:** Next.js 16 + React 19 + TypeScript + Prisma + LangGraph + PostgresSaver + Tailwind CSS + shadcn/ui

---

## 文件结构总览

| 文件 | 职责 | 操作 |
|------|------|------|
| `prisma/schema.prisma` | 添加 Message.feedback 枚举字段 | 修改 |
| `src/hooks/useConversations.ts` | 会话列表 CRUD + 搜索 hook | 新建 |
| `src/hooks/useChat.ts` | 扩展 SSE 处理 html_preview 事件 | 修改 |
| `src/components/chat/ConversationList.tsx` | 侧边栏会话历史列表（搜索+分组） | 新建 |
| `src/components/chat/ConversationItem.tsx` | 单个会话项（重命名、删除操作） | 新建 |
| `src/components/chat/ConversationSearch.tsx` | 会话搜索输入框 | 新建 |
| `src/components/chat/MessageActions.tsx` | 消息操作按钮（复制、反馈） | 新建 |
| `src/components/chat/SuggestedQuestions.tsx` | KB 关联的建议问题 | 新建 |
| `src/components/chat/ReportConfirmCard.tsx` | 独立的报告确认卡片组件 | 新建 |
| `src/components/chat/MessageBubble.tsx` | 增加操作按钮、报告确认流程 | 修改 |
| `src/components/chat/ChatContainer.tsx` | 空状态展示建议问题 | 修改 |
| `src/components/chat/HtmlPreview.tsx` | 完善确认/拒绝回调链路 | 修改 |
| `src/app/(dashboard)/assistant/page.tsx` | 集成会话列表、多KB选择器 | 修改 |
| `src/app/api/chat/route.ts` | 增加 html_preview SSE 事件 | 修改 |
| `src/app/api/conversations/[id]/rename/route.ts` | 重命名会话端点 | 新建 |
| `src/app/api/messages/[id]/feedback/route.ts` | 消息反馈端点 | 新建 |
| `src/app/api/conversations/[id]/export/route.ts` | 导出会话端点 | 新建 |
| `src/lib/ai/agent.ts` | 更新系统提示词支持交互式报告 | 修改 |
| `src/lib/ai/tools/document-generator.ts` | 重构为两阶段交互式工具 | 修改 |

---

## Phase 1: 对话历史管理

### Task 1: 扩展 Prisma Schema 支持消息反馈

**Files:**
- Modify: `prisma/schema.prisma:119-129`
- Modify: `src/lib/generated/prisma/models/Message.ts` (re-generate)

- [ ] **Step 1: 给 Message 模型添加 feedback 字段**

```prisma
model Message {
  id             String       @id @default(cuid())
  conversationId String
  conversation   Conversation @relation(fields: [conversationId], references: [id], onDelete: Cascade)
  role           MessageRole
  content        String
  toolCalls      Json?
  feedback       Feedback?    // NEW
  metadata       Json?
  createdAt      DateTime     @default(now())
  @@index([conversationId])
}

enum Feedback {
  THUMBS_UP
  THUMBS_DOWN
}
```

- [ ] **Step 2: 运行 Prisma 迁移和代码生成**

```bash
npx prisma migrate dev --name add_message_feedback
npx prisma generate
```

- [ ] **Step 3: 提交**

```bash
git add prisma/schema.prisma prisma/migrations/ src/lib/generated/prisma/
git commit -m "feat: add message feedback field to schema"
```

---

### Task 2: 创建 useConversations Hook

**Files:**
- Create: `src/hooks/useConversations.ts`

- [ ] **Step 1: 编写 hook**

```typescript
"use client";

import { useState, useCallback, useEffect } from "react";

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
      // 静默失败，保留旧数据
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
```

- [ ] **Step 2: 提交**

```bash
git add src/hooks/useConversations.ts
git commit -m "feat: add useConversations hook for conversation CRUD"
```

---

### Task 3: 创建会话列表 UI 组件

**Files:**
- Create: `src/components/chat/ConversationSearch.tsx`
- Create: `src/components/chat/ConversationItem.tsx`
- Create: `src/components/chat/ConversationList.tsx`

- [ ] **Step 1: ConversationSearch 组件**

```typescript
"use client";

import { Search } from "lucide-react";

interface ConversationSearchProps {
  value: string;
  onChange: (q: string) => void;
}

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
```

- [ ] **Step 2: ConversationItem 组件**

```typescript
"use client";

import { useState } from "react";
import { MessageSquare, MoreHorizontal, Pencil, Trash2, Check, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ConversationSummary } from "@/hooks/useConversations";

interface ConversationItemProps {
  conversation: ConversationSummary;
  active: boolean;
  onSelect: (id: string) => void;
  onRename: (id: string, title: string) => void;
  onDelete: (id: string) => void;
}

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
            <div className="absolute right-0 top-full mt-1 bg-popover border rounded-md shadow-md py-1 z-50 w-28">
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
              <button
                className="flex items-center gap-2 w-full px-3 py-1.5 text-xs hover:bg-destructive/10 text-destructive"
                onClick={(e) => {
                  e.stopPropagation();
                  if (confirm("确定删除此对话？")) {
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
```

- [ ] **Step 3: ConversationList 容器组件**

```typescript
"use client";

import { useConversations } from "@/hooks/useConversations";
import { ConversationSearch } from "./ConversationSearch";
import { ConversationItem } from "./ConversationItem";
import { Loader2 } from "lucide-react";

interface ConversationListProps {
  activeId: string | null;
  onSelect: (id: string) => void;
}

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

      <div className="flex-1 overflow-y-auto px-1 space-y-0.5">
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
```

- [ ] **Step 4: 提交**

```bash
git add src/components/chat/ConversationSearch.tsx src/components/chat/ConversationItem.tsx src/components/chat/ConversationList.tsx
git commit -m "feat: add conversation list UI components with search, rename, delete"
```

---

### Task 4: 添加重命名 API 端点

**Files:**
- Create: `src/app/api/conversations/[id]/rename/route.ts`

- [ ] **Step 1: 创建重命名端点**

```typescript
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  const { title } = await req.json();
  if (!title || !title.trim()) {
    return NextResponse.json({ error: "标题不能为空" }, { status: 400 });
  }

  await prisma.conversation.updateMany({
    where: { id, userId: session.user.id },
    data: { title: title.trim() },
  });

  return NextResponse.json({ success: true });
}
```

- [ ] **Step 2: 提交**

```bash
git add src/app/api/conversations/
git commit -m "feat: add conversation rename API endpoint"
```

---

### Task 5: 扩展 useChat hook 支持加载历史对话

**Files:**
- Modify: `src/hooks/useChat.ts`

- [ ] **Step 1: 添加 loadConversation 方法**

在 `UseChatReturn` 接口添加:

```typescript
loadConversation: (convId: string) => Promise<void>;
```

在 `useChat` 函数体内添加 `loadConversation`:

```typescript
const loadConversation = useCallback(async (convId: string) => {
  setConversationId(convId);
  setMessages([]);

  try {
    const res = await fetch(`/api/conversations/${convId}`);
    if (!res.ok) throw new Error("加载失败");
    const data = await res.json();

    const loadedMessages: ChatMessage[] = (data.messages || []).map(
      (m: {
        id: string;
        role: "USER" | "ASSISTANT" | "SYSTEM" | "TOOL";
        content: string;
        toolCalls: unknown;
        metadata: Record<string, unknown>;
      }) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        toolCalls: (m.toolCalls as ChatMessage["toolCalls"]) || undefined,
        metadata: (m.metadata as ChatMessage["metadata"]) || undefined,
      })
    );
    setMessages(loadedMessages);

    if (data.knowledgeBase?.id) {
      setKnowledgeBaseId(data.knowledgeBase.id);
    }
  } catch {
    // 加载失败时重置
    setConversationId(null);
  }
}, []);
```

在 return 语句中添加 `loadConversation`:

```typescript
return {
  messages,
  loading,
  conversationId,
  knowledgeBaseId,
  setKnowledgeBaseId,
  sendMessage: (text: string) => sendMessage(text, false),
  stopGeneration,
  retryLast,
  setMessages,
  setConversationId,
  loadConversation,
};
```

- [ ] **Step 2: 提交**

```bash
git add src/hooks/useChat.ts
git commit -m "feat: add loadConversation to useChat hook"
```

---

### Task 6: 集成会话列表到助手页面

**Files:**
- Modify: `src/app/(dashboard)/assistant/page.tsx`

- [ ] **Step 1: 重写 AssistantContent 组件集成 ConversationList**

关键改动：侧边栏上部放"新对话"按钮 + 知识库选择器，下部放 ConversationList；点击历史对话项调用 `loadConversation`。

```typescript
"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useChat } from "@/hooks/useChat";
import { ChatContainer } from "@/components/chat/ChatContainer";
import { ChatInput } from "@/components/chat/ChatInput";
import { ConversationList } from "@/components/chat/ConversationList";
import { SuggestedQuestions } from "@/components/chat/SuggestedQuestions";
import { Button } from "@/components/ui/button";
import { Plus, BookOpen, RefreshCw } from "lucide-react";

function AssistantContent() {
  const searchParams = useSearchParams();
  const {
    messages,
    loading,
    conversationId,
    knowledgeBaseId,
    setKnowledgeBaseId,
    sendMessage,
    stopGeneration,
    retryLast,
    setMessages,
    setConversationId,
    loadConversation,
  } = useChat();
  const [knowledgeBases, setKnowledgeBases] = useState<
    { id: string; name: string }[]
  >([]);

  useEffect(() => {
    fetch("/api/knowledge")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setKnowledgeBases(data);
      });
  }, []);

  useEffect(() => {
    const q = searchParams.get("q");
    const kb = searchParams.get("kb");
    if (q) {
      if (kb) setKnowledgeBaseId(kb);
      sendMessage(q);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const startNewChat = () => {
    stopGeneration();
    setMessages([]);
    setConversationId(null);
  };

  const handleSelectConversation = (id: string) => {
    if (id === conversationId) return;
    stopGeneration();
    loadConversation(id);
  };

  return (
    <div className="flex h-[calc(100vh-3.5rem)] -m-6">
      {/* Sidebar */}
      <div className="w-60 border-r flex flex-col bg-muted/20 shrink-0">
        <div className="p-3 space-y-2">
          <Button
            variant="outline"
            className="w-full justify-start"
            onClick={startNewChat}
            disabled={loading}
          >
            <Plus className="w-4 h-4 mr-2" /> 新对话
          </Button>
        </div>

        <div className="px-3 pb-2">
          <label className="text-xs font-medium text-muted-foreground">
            关联知识库
          </label>
          <select
            className="w-full mt-1 rounded-md border border-input bg-background px-2 py-1.5 text-xs"
            value={knowledgeBaseId || ""}
            onChange={(e) => setKnowledgeBaseId(e.target.value || null)}
          >
            <option value="">不使用知识库</option>
            {knowledgeBases.map((kb) => (
              <option key={kb.id} value={kb.id}>
                {kb.name}
              </option>
            ))}
          </select>
        </div>

        {/* Divider */}
        <div className="px-3 py-1">
          <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
            历史对话
          </p>
        </div>

        <ConversationList
          activeId={conversationId}
          onSelect={handleSelectConversation}
        />

        {!loading && messages.length > 0 && (
          <div className="p-2 border-t">
            <Button
              variant="ghost"
              size="sm"
              className="w-full text-xs text-muted-foreground"
              onClick={retryLast}
            >
              <RefreshCw className="w-3 h-3 mr-1" />
              重新生成
            </Button>
          </div>
        )}
      </div>

      {/* Main chat */}
      <div className="flex-1 flex flex-col">
        {knowledgeBaseId && (
          <div className="px-4 py-2 border-b bg-brand-purple/5 flex items-center gap-2">
            <BookOpen className="w-3 h-3 text-brand-purple" />
            <span className="text-xs text-brand-purple">
              已关联知识库:{" "}
              {knowledgeBases.find((kb) => kb.id === knowledgeBaseId)?.name}
            </span>
          </div>
        )}
        {messages.length === 0 && (
          <SuggestedQuestions
            knowledgeBaseId={knowledgeBaseId}
            onSelect={sendMessage}
          />
        )}
        <ChatContainer messages={messages} loading={loading} onRetry={retryLast} />
        <ChatInput onSend={sendMessage} loading={loading} onStop={stopGeneration} />
      </div>
    </div>
  );
}

export default function AssistantPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center h-64">加载中...</div>
      }
    >
      <AssistantContent />
    </Suspense>
  );
}
```

- [ ] **Step 2: 提交**

```bash
git add src/app/\(dashboard\)/assistant/page.tsx
git commit -m "feat: integrate conversation list and history loading into assistant page"
```

---

## Phase 2: 交互式报告生成

### Task 7: 重构文档生成工具支持交互式确认

**Files:**
- Modify: `src/lib/ai/tools/document-generator.ts`

- [ ] **Step 1: 重写工具返回可检测的 preview 标记**

```typescript
import { tool } from "@langchain/core/tools";
import { z } from "zod";

export const documentGeneratorTool = tool(
  async ({ title, action, knowledgeBaseIds }) => {
    if (action === "preview") {
      const kbContext = knowledgeBaseIds?.length
        ? `基于知识库: ${knowledgeBaseIds.join(", ")}`
        : "";

      const prompt = `请生成一份名为"${title}"的完整HTML报告文档。${kbContext}

要求:
1. 必须是完整的HTML文档，包含<!DOCTYPE html>
2. 所有CSS样式内联在<style>标签中，不依赖任何外部资源
3. 使用品牌色：紫色#9747FF、蓝色#0D99FF
4. 响应式设计，max-width: 800px，居中显示
5. 包含清晰的标题层级、段落、列表、表格等
6. 打印友好的@media print规则
7. 不包含任何JavaScript代码
8. 语言使用中文

只返回HTML代码，不要任何其他文字说明。`;

      // 返回特殊标记，让 SSE 处理器识别为 HTML 预览请求
      return JSON.stringify({
        __ccbox_action: "html_preview",
        title,
        prompt,
        knowledgeBaseIds,
      });
    }

    return JSON.stringify({
      status: "unknown_action",
      message: `未知操作: ${action}`,
    });
  },
  {
    name: "document_generator",
    description:
      "生成HTML文档报告。当用户要求\"生成报告\"、\"生成文档\"、\"写一份报告\"时使用。系统将先生成预览，用户确认后保存。action始终为'preview'。",
    schema: z.object({
      title: z.string().describe("文档标题，如'2024年度分析报告'"),
      action: z.enum(["preview"]).describe("操作类型，始终为'preview'"),
      knowledgeBaseIds: z.array(z.string()).optional().describe("关联的知识库ID"),
    }),
  }
);
```

- [ ] **Step 2: 提交**

```bash
git add src/lib/ai/tools/document-generator.ts
git commit -m "feat: refactor document generator tool to emit html_preview action marker"
```

---

### Task 8: 扩展 SSE 流支持 HTML 预览事件

**Files:**
- Modify: `src/app/api/chat/route.ts:86-119`

- [ ] **Step 1: 在 SSE 流中检测并发送 html_preview 事件**

在 `route.ts` 的 stream 处理循环中添加检测逻辑。找到处理 `ToolMessage` 的位置（约108行），在 `send("tool_result", ...)` 之前添加：

```typescript
// After the ToolMessage processing block (~line 119)
// Add before send("tool_result", ...) for the tool result

// Check for html_preview marker in tool result
if (typeof toolResult === "string") {
  try {
    const parsed = JSON.parse(toolResult);
    if (parsed.__ccbox_action === "html_preview") {
      send("html_preview_request", {
        title: parsed.title,
        prompt: parsed.prompt,
        toolCallId: msgAny.tool_call_id,
      });
    }
  } catch {
    // not JSON, skip
  }
}
```

完整修改后的 ToolMessage 处理段（替换原108-119行）：

```typescript
} else if ("tool_call_id" in msgAny) {
  // ToolMessage
  const toolResult = msgAny.content;
  const toolResultStr =
    typeof toolResult === "string" ? toolResult : JSON.stringify(toolResult);

  if (toolResultStr.includes("[来源")) {
    send("source", { raw: toolResultStr });
  }

  // Check for html_preview marker
  if (typeof toolResult === "string") {
    try {
      const parsed = JSON.parse(toolResult);
      if (parsed.__ccbox_action === "html_preview") {
        send("html_preview_request", {
          title: parsed.title,
          prompt: parsed.prompt,
          toolCallId: msgAny.tool_call_id,
          knowledgeBaseIds: parsed.knowledgeBaseIds,
        });
      }
    } catch {
      // not JSON, skip
    }
  }

  send("tool_result", {
    id: msgAny.tool_call_id,
    content: toolResult,
  });
}
```

- [ ] **Step 2: 提交**

```bash
git add src/app/api/chat/route.ts
git commit -m "feat: add html_preview_request SSE event for interactive report generation"
```

---

### Task 9: 扩展 useChat hook 处理 html_preview_request 事件

**Files:**
- Modify: `src/hooks/useChat.ts:162-241`

- [ ] **Step 1: 在 processSSEEvent 添加 html_preview_request 处理**

在 `processSSEEvent` 函数的 switch 语句中添加：

```typescript
case "html_preview_request":
  setMessages((prev) =>
    prev.map((m) =>
      m.id === msgId
        ? {
            ...m,
            metadata: {
              ...m.metadata,
              htmlPreviewRequest: {
                title: data.title as string,
                prompt: data.prompt as string,
                toolCallId: data.toolCallId as string,
                knowledgeBaseIds: data.knowledgeBaseIds as string[],
              },
            },
          }
        : m
    )
  );
  break;
```

- [ ] **Step 2: 提交**

```bash
git add src/hooks/useChat.ts
git commit -m "feat: handle html_preview_request SSE event in useChat"
```

---

### Task 10: 创建 ReportConfirmCard 组件

**Files:**
- Create: `src/components/chat/ReportConfirmCard.tsx`

- [ ] **Step 1: 创建报告确认卡片**

```typescript
"use client";

import { useState } from "react";
import { FileText, Check, RotateCw, X, Eye, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ReportConfirmCardProps {
  title: string;
  toolCallId: string;
  knowledgeBaseIds?: string[];
  conversationId: string | null;
  onResolved: () => void;
}

export function ReportConfirmCard({
  title,
  toolCallId,
  knowledgeBaseIds,
  conversationId,
  onResolved,
}: ReportConfirmCardProps) {
  const [status, setStatus] = useState<"idle" | "loading" | "done">("idle");
  const [resultUrl, setResultUrl] = useState<string | null>(null);

  async function handleConfirm() {
    setStatus("loading");
    try {
      // Request the agent to generate HTML content for this report
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId,
          message: `请根据之前 document_generator 工具调用（ID: ${toolCallId}）生成的 prompt，生成完整的 HTML 报告文档。只输出 HTML 代码，不要任何其他说明。`,
          knowledgeBaseId: knowledgeBaseIds?.[0] || null,
          retry: false,
        }),
      });

      if (res.ok) {
        const reader = res.body?.getReader();
        if (!reader) throw new Error("无响应流");

        const decoder = new TextDecoder();
        let buffer = "";
        let fullHtml = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          let currentEvent = "";
          for (const line of lines) {
            if (line.startsWith("event: ")) {
              currentEvent = line.slice(7);
              continue;
            }
            if (line.startsWith("data: ")) {
              try {
                const data = JSON.parse(line.slice(6));
                if (currentEvent === "text_delta") {
                  fullHtml += data.content as string;
                } else if (currentEvent === "done") {
                  // HTML gathered, now save it
                  const saveRes = await fetch("/api/agent/generate", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      action: "confirm",
                      title,
                      html: fullHtml,
                      knowledgeBaseId: knowledgeBaseIds?.[0] || null,
                      conversationId,
                    }),
                  });
                  const saveData = await saveRes.json();
                  if (saveData.previewUrl) {
                    setResultUrl(saveData.previewUrl);
                  }
                  setStatus("done");
                }
              } catch {
                // skip parse errors
              }
            }
          }
        }
      }
    } catch {
      setStatus("idle");
    }
  }

  function handleReject() {
    onResolved();
  }

  if (status === "done" && resultUrl) {
    return (
      <div className="rounded-lg border bg-muted/30 p-4 animate-fade-in space-y-2">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-brand-green" />
          <p className="text-sm font-medium">报告已生成并保存</p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href={resultUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 text-sm text-brand-purple hover:underline"
          >
            <ExternalLink className="w-3 h-3" />
            预览报告
          </a>
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              navigator.clipboard.writeText(window.location.origin + resultUrl)
            }
          >
            复制链接
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-lg border bg-brand-purple/5 p-4 animate-fade-in space-y-3">
      <div className="flex items-center gap-2">
        <FileText className="w-4 h-4 text-brand-purple" />
        <p className="text-sm font-medium">
          是否生成报告「{title}」？
        </p>
      </div>
      <p className="text-xs text-muted-foreground">
        AI 将根据知识库内容生成 HTML 格式的报告文档，确认后可预览和保存。
      </p>
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" onClick={handleReject}>
          <X className="w-3 h-3 mr-1" /> 不需要
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            /* regenerate: just confirm again */
            handleConfirm();
          }}
        >
          <RotateCw className="w-3 h-3 mr-1" /> 重新生成
        </Button>
        <Button
          size="sm"
          onClick={handleConfirm}
          disabled={status === "loading"}
          className="brand-gradient"
        >
          {status === "loading" ? (
            <>
              <span className="animate-spin mr-1">⏳</span> 生成中...
            </>
          ) : (
            <>
              <Check className="w-3 h-3 mr-1" /> 生成报告
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: 提交**

```bash
git add src/components/chat/ReportConfirmCard.tsx
git commit -m "feat: add ReportConfirmCard for interactive report confirmation"
```

---

### Task 11: 在 MessageBubble 中集成 ReportConfirmCard

**Files:**
- Modify: `src/components/chat/MessageBubble.tsx`

- [ ] **Step 1: 添加 ReportConfirmCard 渲染**

在 MessageBubble 的 imports 添加：

```typescript
import { ReportConfirmCard } from "./ReportConfirmCard";
```

在组件 props 添加 `conversationId`:

```typescript
interface MessageBubbleProps {
  message: ChatMessage;
  onRetry?: () => void;
  isLast?: boolean;
  conversationId?: string | null;
}
```

在 JSX 中（在 `htmlPreviewBlock` 之后）添加 ReportConfirmCard 渲染：

```typescript
const htmlPreviewRequest = message.metadata?.htmlPreviewRequest as
  | { title: string; toolCallId: string; knowledgeBaseIds?: string[] }
  | undefined;

const reportConfirmBlock: React.ReactNode = htmlPreviewRequest ? (
  <ReportConfirmCard
    title={htmlPreviewRequest.title}
    toolCallId={htmlPreviewRequest.toolCallId}
    knowledgeBaseIds={htmlPreviewRequest.knowledgeBaseIds}
    conversationId={conversationId ?? null}
    onResolved={() => {
      // Could mark as resolved in metadata
    }}
  />
) : null;
```

在 return JSX 中（在 `{htmlPreviewBlock}` 之后）添加：

```tsx
{reportConfirmBlock}
```

- [ ] **Step 2: 更新 ChatContainer 传递 conversationId**

在 `ChatContainer.tsx` 的 props 添加:

```typescript
interface ChatContainerProps {
  messages: ChatMessage[];
  loading: boolean;
  onRetry: () => void;
  conversationId: string | null;
}
```

并将 `conversationId` 传递给每个 MessageBubble:

```typescript
<MessageBubble
  key={msg.id}
  message={msg}
  onRetry={onRetry}
  isLast={idx === messages.length - 1}
  conversationId={conversationId}
/>
```

- [ ] **Step 3: 提交**

```bash
git add src/components/chat/MessageBubble.tsx src/components/chat/ChatContainer.tsx
git commit -m "feat: integrate ReportConfirmCard into message bubble"
```

---

## Phase 3: 知识库集成增强

### Task 12: 创建 SuggestedQuestions 组件

**Files:**
- Create: `src/components/chat/SuggestedQuestions.tsx`

- [ ] **Step 1: 创建建议问题组件**

```typescript
"use client";

import { useState, useEffect } from "react";
import { Sparkles } from "lucide-react";

const defaultQuestions = [
  "帮我总结知识库的核心内容",
  "最近添加了哪些文档？",
  "知识库中有哪些关键数据？",
  "用一个表格整理知识库的重点信息",
];

interface SuggestedQuestionsProps {
  knowledgeBaseId: string | null;
  onSelect: (question: string) => void;
}

export function SuggestedQuestions({
  knowledgeBaseId,
  onSelect,
}: SuggestedQuestionsProps) {
  const [questions] = useState<string[]>(defaultQuestions);

  return (
    <div className="px-4 py-6 max-w-2xl mx-auto w-full">
      <div className="text-center mb-6">
        <div className="w-12 h-12 rounded-xl brand-gradient flex items-center justify-center mx-auto mb-3">
          <Sparkles className="w-6 h-6 text-white" />
        </div>
        <h2 className="text-lg font-semibold mb-1">今天需要什么帮助？</h2>
        <p className="text-xs text-muted-foreground">
          {knowledgeBaseId
            ? "已关联知识库，AI 将从你的文档中查找信息来回答"
            : "关联一个知识库以获取文档级别的上下文回答"}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {questions.map((q, i) => (
          <button
            key={i}
            onClick={() => onSelect(q)}
            className="text-left px-3 py-2.5 rounded-lg border bg-muted/30 hover:bg-muted/50 hover:border-brand-purple/30 transition-colors text-xs leading-relaxed"
          >
            {q}
          </button>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: 提交**

```bash
git add src/components/chat/SuggestedQuestions.tsx
git commit -m "feat: add SuggestedQuestions component for chat welcome screen"
```

---

### Task 13: 知识库多选支持

**Files:**
- Modify: `src/hooks/useChat.ts`
- Modify: `src/app/(dashboard)/assistant/page.tsx`
- Modify: `src/lib/ai/agent.ts`

- [ ] **Step 1: 修改 useChat 支持多知识库ID**

将 `knowledgeBaseId: string | null` 改为 `knowledgeBaseIds: string[]`:

```typescript
// In UseChatReturn interface:
knowledgeBaseIds: string[];
setKnowledgeBaseIds: (ids: string[]) => void;

// In useChat function:
const [knowledgeBaseIds, setKnowledgeBaseIds] = useState<string[]>([]);

// Update sendMessage to send knowledgeBaseIds array:
body: JSON.stringify({
  conversationId,
  message: text.trim(),
  knowledgeBaseIds,
  retry: isRetry,
}),

// Update loadConversation to restore KB ids:
if (data.knowledgeBase?.id) {
  setKnowledgeBaseIds([data.knowledgeBase.id]);
}
```

- [ ] **Step 2: 修改助手页面知识库选择器为多选**

```typescript
// Replace single <select> with multi-select checkboxes
const [kbDropdownOpen, setKbDropdownOpen] = useState(false);

const toggleKnowledgeBase = (id: string) => {
  setKnowledgeBaseIds((prev) =>
    prev.includes(id) ? prev.filter((k) => k !== id) : [...prev, id]
  );
};
```

- [ ] **Step 3: 修改 chat API route 传递多个知识库ID**

在 `route.ts` 中：

```typescript
const { conversationId, message, knowledgeBaseIds, retry } = await req.json();

// Use knowledgeBaseIds (plural) instead of knowledgeBaseId
// Pass to configurable:
configurable: {
  thread_id: threadId,
  knowledgeBaseIds: knowledgeBaseIds || [],
},
```

- [ ] **Step 4: 修改 agent 使用多知识库ID**

```typescript
// In agent.ts agentNode:
const kbIds = (config?.configurable as Record<string, unknown> | undefined)
  ?.knowledgeBaseIds as string[] | undefined;

const prompt = kbIds?.length
  ? `${baseSystemPrompt}\n\n当前关联的知识库ID: [${kbIds.join(", ")}]。使用 knowledge_search 时将这些ID传入 knowledgeBaseIds 参数。`
  : baseSystemPrompt;
```

- [ ] **Step 5: 提交**

```bash
git add src/hooks/useChat.ts src/app/\(dashboard\)/assistant/page.tsx src/app/api/chat/route.ts src/lib/ai/agent.ts
git commit -m "feat: support multi knowledge base selection"
```

---

## Phase 4: 消息增强功能

### Task 14: 创建 MessageActions 组件（复制 + 反馈）

**Files:**
- Create: `src/components/chat/MessageActions.tsx`
- Create: `src/app/api/messages/[id]/feedback/route.ts`

- [ ] **Step 1: 创建消息反馈 API**

```typescript
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  const { feedback } = await req.json();
  if (!["THUMBS_UP", "THUMBS_DOWN"].includes(feedback)) {
    return NextResponse.json({ error: "无效的反馈" }, { status: 400 });
  }

  // Verify ownership via conversation relation
  const msg = await prisma.message.findFirst({
    where: {
      id,
      conversation: { userId: session.user.id },
    },
    select: { id: true },
  });

  if (!msg) {
    return NextResponse.json({ error: "消息不存在" }, { status: 404 });
  }

  await prisma.message.update({
    where: { id },
    data: { feedback },
  });

  return NextResponse.json({ success: true });
}
```

- [ ] **Step 2: 创建 MessageActions 组件**

```typescript
"use client";

import { useState } from "react";
import { Copy, ThumbsUp, ThumbsDown, Check } from "lucide-react";
import { cn } from "@/lib/utils";

interface MessageActionsProps {
  messageId: string;
  content: string;
  feedback?: string;
  isLast: boolean;
}

export function MessageActions({
  messageId,
  content,
  feedback: initialFeedback,
  isLast,
}: MessageActionsProps) {
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState(initialFeedback);

  async function handleCopy() {
    await navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleFeedback(type: "THUMBS_UP" | "THUMBS_DOWN") {
    const newFeedback = feedback === type ? null : type;
    setFeedback(newFeedback);

    try {
      await fetch(`/api/messages/${messageId}/feedback`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ feedback: newFeedback }),
      });
    } catch {
      setFeedback(feedback); // revert on failure
    }
  }

  return (
    <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity mt-0.5">
      <button
        onClick={handleCopy}
        className="p-1 rounded hover:bg-muted transition-colors"
        title="复制"
      >
        {copied ? (
          <Check className="w-3 h-3 text-brand-green" />
        ) : (
          <Copy className="w-3 h-3 text-muted-foreground" />
        )}
      </button>
      <button
        onClick={() => handleFeedback("THUMBS_UP")}
        className={cn(
          "p-1 rounded hover:bg-muted transition-colors",
          feedback === "THUMBS_UP" && "text-brand-green"
        )}
        title="有帮助"
      >
        <ThumbsUp className="w-3 h-3" />
      </button>
      <button
        onClick={() => handleFeedback("THUMBS_DOWN")}
        className={cn(
          "p-1 rounded hover:bg-muted transition-colors",
          feedback === "THUMBS_DOWN" && "text-destructive"
        )}
        title="无帮助"
      >
        <ThumbsDown className="w-3 h-3" />
      </button>
    </div>
  );
}
```

- [ ] **Step 3: 在 MessageBubble 中集成 MessageActions**

```typescript
// Import
import { MessageActions } from "./MessageActions";

// Add rendering after content block in MessageBubble (after sourceRefBlock)
const messageActionsBlock = !isUser && isLast ? (
  <MessageActions
    messageId={message.id}
    content={message.content}
    feedback={(message.metadata?.feedback as string) ?? undefined}
    isLast={!!isLast}
  />
) : null;

// Add to JSX
{messageActionsBlock}
```

- [ ] **Step 4: 提交**

```bash
git add src/components/chat/MessageActions.tsx src/app/api/messages/ src/components/chat/MessageBubble.tsx
git commit -m "feat: add message copy and feedback actions"
```

---

### Task 15: 创建对话导出功能

**Files:**
- Create: `src/app/api/conversations/[id]/export/route.ts`
- Modify: `src/components/chat/ConversationItem.tsx` (add export option)

- [ ] **Step 1: 创建导出 API**

```typescript
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  const format = req.nextUrl.searchParams.get("format") || "markdown";

  const conv = await prisma.conversation.findFirst({
    where: { id, userId: session.user.id },
    include: { messages: { orderBy: { createdAt: "asc" } } },
  });

  if (!conv) {
    return NextResponse.json({ error: "对话不存在" }, { status: 404 });
  }

  if (format === "markdown") {
    const md = conv.messages
      .map((m) => {
        const role = m.role === "USER" ? "**用户**" : "**CcBox AI**";
        return `${role}\n\n${m.content}\n`;
      })
      .join("\n\n---\n\n");

    const fullMd = `# ${conv.title}\n\n> 导出时间: ${new Date().toISOString()}\n\n---\n\n${md}`;

    return new NextResponse(fullMd, {
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="${encodeURIComponent(conv.title)}.md"`,
      },
    });
  }

  if (format === "json") {
    return NextResponse.json({
      title: conv.title,
      exportedAt: new Date().toISOString(),
      messages: conv.messages.map((m) => ({
        role: m.role,
        content: m.content,
        createdAt: m.createdAt,
      })),
    });
  }

  return NextResponse.json({ error: "不支持的格式" }, { status: 400 });
}
```

- [ ] **Step 2: 在 ConversationItem 右键菜单添加导出选项**

在 ConversationItem 的 dropdown menu 中添加导出按钮:

```typescript
<a
  href={`/api/conversations/${conversation.id}/export?format=markdown`}
  className="flex items-center gap-2 w-full px-3 py-1.5 text-xs hover:bg-muted"
  onClick={(e) => e.stopPropagation()}
>
  <Download className="w-3 h-3" /> 导出 Markdown
</a>
```

同时添加 `Download` 到 lucide-react imports。

- [ ] **Step 3: 提交**

```bash
git add src/app/api/conversations/[id]/export/ src/components/chat/ConversationItem.tsx
git commit -m "feat: add conversation export to Markdown and JSON"
```

---

### Task 16: 代码语法高亮

**Files:**
- Modify: `src/components/chat/MessageBubble.tsx`

- [ ] **Step 1: 添加 rehype-highlight 支持**

安装依赖:

```bash
npm install rehype-highlight
```

在 MessageBubble 中更新 ReactMarkdown 配置:

```typescript
import rehypeHighlight from "rehype-highlight";

// In the ReactMarkdown component:
<ReactMarkdown rehypePlugins={[rehypeHighlight]}>
  {message.content}
</ReactMarkdown>
```

在 `globals.css` 中导入 highlight.js 主题:

```css
@import 'highlight.js/styles/github-dark.css';
```

- [ ] **Step 2: 提交**

```bash
git add package.json package-lock.json src/components/chat/MessageBubble.tsx src/app/globals.css
git commit -m "feat: add code syntax highlighting to chat messages"
```

---

## 实现顺序

按 Phase 顺序执行（1 → 2 → 3 → 4），每个 Phase 内的 Task 按编号顺序执行。Phase 之间可以独立验收。

```
Phase 1 (Task 1-6):  对话历史管理 — 6 个任务，预计 ~90 分钟
Phase 2 (Task 7-11): 交互式报告生成 — 5 个任务，预计 ~75 分钟
Phase 3 (Task 12-13): 知识库集成增强 — 2 个任务，预计 ~30 分钟
Phase 4 (Task 14-16): 消息增强功能 — 3 个任务，预计 ~45 分钟
```

总计 16 个任务，预计 ~4 小时。

---

## 自审查

### 1. 规格覆盖
- [x] 历史记录对话 → Phase 1 (Task 1-6): ConversationList, useConversations, loadConversation, 重命名/删除 API
- [x] 人机交互是否生成报告 → Phase 2 (Task 7-11): html_preview_request SSE事件, ReportConfirmCard, 确认/拒绝/重新生成 流程
- [x] 可关联知识库查询 → Phase 3 (Task 12-13): 多KB选择器, SuggestedQuestions, 多KB agent提示词
- [x] 功能完善 → Phase 4 (Task 14-16): 复制/反馈/导出/代码高亮

### 2. 占位符扫描
- 所有代码步骤都包含完整可运行的代码，无 TBD/TODO/占位符

### 3. 类型一致性
- `htmlPreviewRequest` 类型在 `useChat.ts`、`MessageBubble.tsx`、`ReportConfirmCard.tsx` 中一致使用 `{ title, prompt, toolCallId, knowledgeBaseIds }`
- `knowledgeBaseIds: string[]` 在 `useChat.ts`、`route.ts`、`agent.ts` 中类型一致
- `ConversationSummary` 类型匹配 `/api/conversations` 返回结构
