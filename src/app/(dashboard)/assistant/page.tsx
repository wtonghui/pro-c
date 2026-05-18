"use client";

import { useState, useEffect, Suspense, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { useChat } from "@/hooks/useChat";
import { ChatContainer } from "@/components/chat/ChatContainer";
import { ChatInput } from "@/components/chat/ChatInput";
import { ConversationList } from "@/components/chat/ConversationList";
import { SuggestedQuestions } from "@/components/chat/SuggestedQuestions";
import { Button } from "@/components/ui/button";
import { Plus, BookOpen, RefreshCw, Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

function AssistantContent() {
  const searchParams = useSearchParams();
  const {
    messages,
    loading,
    conversationId,
    knowledgeBaseIds,
    setKnowledgeBaseIds,
    sendMessage,
    stopGeneration,
    retryLast,
    loadConversation,
    setMessages,
    setConversationId,
  } = useChat();
  const [knowledgeBases, setKnowledgeBases] = useState<
    { id: string; name: string }[]
  >([]);
  const [kbDropdownOpen, setKbDropdownOpen] = useState(false);
  const kbDropdownRef = useRef<HTMLDivElement>(null);

  // 获取知识库列表
  useEffect(() => {
    fetch("/api/knowledge")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setKnowledgeBases(data);
      });
  }, []);

  // 点击外部关闭下拉
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (kbDropdownRef.current && !kbDropdownRef.current.contains(e.target as Node)) {
        setKbDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  // 处理 URL 参数跳转（从其他地方携带问题进入）
  useEffect(() => {
    const q = searchParams.get("q");
    const kb = searchParams.get("kb");
    if (q) {
      if (kb) setKnowledgeBaseIds([kb]);
      sendMessage(q);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 切换知识库选中状态
  const toggleKB = (id: string) => {
    setKnowledgeBaseIds((prev) =>
      prev.includes(id) ? prev.filter((k) => k !== id) : [...prev, id]
    );
  };

  // 开始新对话
  const startNewChat = () => {
    stopGeneration();
    setMessages([]);
    setConversationId(null);
  };

  // 点击历史对话项加载该对话
  const handleSelectConversation = (id: string) => {
    if (id === conversationId) return;
    stopGeneration();
    loadConversation(id);
  };

  // 已选知识库的名称列表
  const selectedKBNames = knowledgeBases
    .filter((kb) => knowledgeBaseIds.includes(kb.id))
    .map((kb) => kb.name);

  return (
    <div className="flex h-[calc(100vh-3.5rem)] -m-6">
      {/* 左侧边栏 */}
      <div className="w-60 border-r flex flex-col bg-muted/20 shrink-0">
        {/* 新对话按钮 */}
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

        {/* 多选知识库下拉 */}
        <div className="px-3 pb-2" ref={kbDropdownRef}>
          <label className="text-xs font-medium text-muted-foreground">
            关联知识库
          </label>
          <button
            className={cn(
              "w-full mt-1 rounded-md border border-input bg-background px-2 py-1.5 text-xs flex items-center justify-between",
              knowledgeBaseIds.length > 0 && "border-brand-purple/50"
            )}
            onClick={() => setKbDropdownOpen(!kbDropdownOpen)}
          >
            <span className="truncate text-left">
              {selectedKBNames.length > 0
                ? selectedKBNames.join(", ")
                : "不使用知识库"}
            </span>
            <ChevronDown className="w-3 h-3 shrink-0 text-muted-foreground ml-1" />
          </button>

          {kbDropdownOpen && (
            <div className="absolute z-50 mt-1 w-56 bg-popover border rounded-md shadow-md max-h-48 overflow-y-auto">
              {knowledgeBases.length === 0 ? (
                <p className="px-3 py-2 text-xs text-muted-foreground">暂无知识库</p>
              ) : (
                knowledgeBases.map((kb) => {
                  const selected = knowledgeBaseIds.includes(kb.id);
                  return (
                    <button
                      key={kb.id}
                      className={cn(
                        "flex items-center gap-2 w-full px-3 py-2 text-xs hover:bg-muted transition-colors",
                        selected && "bg-brand-purple/5"
                      )}
                      onClick={() => toggleKB(kb.id)}
                    >
                      <span
                        className={cn(
                          "w-4 h-4 rounded border flex items-center justify-center shrink-0",
                          selected
                            ? "bg-brand-purple border-brand-purple"
                            : "border-input"
                        )}
                      >
                        {selected && <Check className="w-3 h-3 text-white" />}
                      </span>
                      <span className="truncate">{kb.name}</span>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* 历史对话标题 */}
        <div className="px-3 py-1">
          <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
            历史对话
          </p>
        </div>

        {/* 历史对话列表 */}
        <ConversationList
          activeId={conversationId}
          onSelect={handleSelectConversation}
        />

        {/* 重新生成按钮 */}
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

      {/* 主聊天区域 */}
      <div className="flex-1 flex flex-col">
        {/* 知识库关联提示 */}
        {knowledgeBaseIds.length > 0 && (
          <div className="px-4 py-2 border-b bg-brand-purple/5 flex items-center gap-2">
            <BookOpen className="w-3 h-3 text-brand-purple" />
            <span className="text-xs text-brand-purple">
              已关联知识库: {selectedKBNames.join(", ")}
            </span>
          </div>
        )}

        {/* 欢迎引导：无消息时展示建议问题 */}
        {messages.length === 0 && (
          <SuggestedQuestions
            knowledgeBaseId={knowledgeBaseIds[0] || null}
            onSelect={sendMessage}
          />
        )}

        <ChatContainer
          messages={messages}
          loading={loading}
          onRetry={retryLast}
          conversationId={conversationId}
        />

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
