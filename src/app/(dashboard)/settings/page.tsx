"use client";

import { useSession } from "next-auth/react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";

export default function SettingsPage() {
  const { data: session } = useSession() ?? {};

  const initials = session?.user?.name
    ? session.user.name.slice(0, 2).toUpperCase()
    : session?.user?.email?.slice(0, 2).toUpperCase() || "U";

  return (
    <div className="space-y-6 max-w-2xl animate-fade-in">
      <h1 className="text-2xl font-bold">设置</h1>

      <Card>
        <CardHeader>
          <CardTitle>个人信息</CardTitle>
          <CardDescription>你的账号基本信息</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-4">
            <Avatar className="w-16 h-16">
              <AvatarFallback className="text-lg brand-gradient text-white">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div>
              <p className="font-medium">{session?.user?.name || "未设置"}</p>
              <p className="text-sm text-muted-foreground">
                {session?.user?.email}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>模型配置</CardTitle>
          <CardDescription>
            当前使用的 AI 模型配置（通过 Ollama 本地部署）
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm">LLM 模型</span>
            <Badge variant="secondary">
              {process.env.NEXT_PUBLIC_OLLAMA_LLM_MODEL || "qwen2.5:14b"}
            </Badge>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm">Embedding 模型</span>
            <Badge variant="secondary">
              qwen3-embedding:0.6b
            </Badge>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm">向量维度</span>
            <Badge variant="outline">1024</Badge>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
