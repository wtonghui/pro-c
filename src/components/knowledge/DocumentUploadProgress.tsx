"use client";

import { Progress } from "@/components/ui/progress";
import { Loader2, CheckCircle2, XCircle } from "lucide-react";

interface UploadFile {
  status: "uploading" | "processing" | "done" | "error";
  progress: number;
  stage?: string;
  stagePercent?: number;
  error?: string;
}

const stageLabels: Record<string, string> = {
  parsing: "解析文档",
  chunking: "文本分块",
  embedding: "向量嵌入",
};

export function DocumentUploadProgress({ file }: { file: UploadFile }) {
  if (file.status === "error") {
    return (
      <div className="flex items-center gap-1.5 text-xs text-destructive">
        <XCircle className="w-3 h-3" />
        <span>{file.error || "处理失败"}</span>
      </div>
    );
  }

  if (file.status === "done") {
    return (
      <div className="flex items-center gap-1.5 text-xs text-brand-green">
        <CheckCircle2 className="w-3 h-3" />
        <span>处理完成</span>
      </div>
    );
  }

  if (file.status === "uploading") {
    return (
      <div>
        <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
          <span>上传中</span>
          <span>{file.progress}%</span>
        </div>
        <Progress value={file.progress} className="h-1.5" />
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
        <div className="flex items-center gap-1">
          <Loader2 className="w-3 h-3 animate-spin" />
          <span>{stageLabels[file.stage || "parsing"] || "处理中"}</span>
        </div>
        <span>{file.stagePercent}%</span>
      </div>
      <Progress value={file.stagePercent || 0} className="h-1.5" />
    </div>
  );
}
