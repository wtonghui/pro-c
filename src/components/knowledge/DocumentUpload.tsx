"use client";

import { useCallback, useState, useRef } from "react";
import { Upload, X, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DocumentUploadProgress } from "./DocumentUploadProgress";

interface UploadFile {
  id: string;
  name: string;
  size: number;
  progress: number;
  docId?: string;
  status: "uploading" | "processing" | "done" | "error";
  error?: string;
  stage?: string;
  stagePercent?: number;
}

export function DocumentUpload({ knowledgeBaseId }: { knowledgeBaseId: string }) {
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const uploadFile = useCallback(async (file: File) => {
    const uploadId = crypto.randomUUID();
    const newFile: UploadFile = {
      id: uploadId,
      name: file.name,
      size: file.size,
      progress: 0,
      status: "uploading",
    };

    setFiles((prev) => [...prev, newFile]);

    const formData = new FormData();
    formData.append("file", file);
    formData.append("knowledgeBaseId", knowledgeBaseId);

    const xhr = new XMLHttpRequest();

    xhr.upload.addEventListener("progress", (e) => {
      if (e.lengthComputable) {
        setFiles((prev) =>
          prev.map((f) =>
            f.id === uploadId
              ? { ...f, progress: Math.round((e.loaded / e.total) * 100) }
              : f
          )
        );
      }
    });

    xhr.addEventListener("load", () => {
      if (xhr.status === 201) {
        const { document } = JSON.parse(xhr.responseText);
        setFiles((prev) =>
          prev.map((f) =>
            f.id === uploadId
              ? { ...f, docId: document.id, status: "processing", stage: "parsing", stagePercent: 0 }
              : f
          )
        );

        const eventSource = new EventSource(
          `/api/documents/${document.id}/progress`
        );
        eventSource.addEventListener("progress", (e) => {
          const { stage, percent, message } = JSON.parse(e.data);
          setFiles((prev) =>
            prev.map((f) =>
              f.docId === document.id
                ? { ...f, stage, stagePercent: percent }
                : f
            )
          );
        });
        eventSource.addEventListener("done", () => {
          setFiles((prev) =>
            prev.map((f) =>
              f.docId === document.id ? { ...f, status: "done", stagePercent: 100 } : f
            )
          );
          eventSource.close();
        });
        eventSource.addEventListener("failed", (e) => {
          setFiles((prev) =>
            prev.map((f) =>
              f.docId === document.id
                ? { ...f, status: "error", error: "处理失败" }
                : f
            )
          );
          eventSource.close();
        });
      } else {
        setFiles((prev) =>
          prev.map((f) =>
            f.id === uploadId ? { ...f, status: "error", error: "上传失败" } : f
          )
        );
      }
    });

    xhr.addEventListener("error", () => {
      setFiles((prev) =>
        prev.map((f) =>
          f.id === uploadId ? { ...f, status: "error", error: "网络错误" } : f
        )
      );
    });

    xhr.open("POST", "/api/documents/upload");
    xhr.send(formData);
  }, [knowledgeBaseId]);

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    for (const file of e.dataTransfer.files) {
      uploadFile(file);
    }
  }

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = e.target.files;
    if (selected) {
      for (const file of selected) {
        uploadFile(file);
      }
    }
    if (inputRef.current) inputRef.current.value = "";
  }

  function removeFile(id: string) {
    setFiles((prev) => prev.filter((f) => f.id !== id));
  }

  return (
    <div className="space-y-4">
      <div
        className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
          dragOver
            ? "border-brand-purple bg-brand-purple/5"
            : "border-border hover:border-brand-purple/50"
        }`}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
      >
        <input
          ref={inputRef}
          type="file"
          className="hidden"
          multiple
          onChange={handleFileSelect}
          accept=".pdf,.docx,.txt,.md,.csv,.json,.html,.htm"
        />
        <Upload className="w-10 h-10 mx-auto mb-3 text-muted-foreground" />
        <p className="text-sm font-medium">拖拽文件到此处上传</p>
        <p className="text-xs text-muted-foreground mt-1">
          或点击选择文件 · PDF, DOCX, TXT, MD, CSV, HTML
        </p>
      </div>

      {files.length > 0 && (
        <div className="space-y-2">
          {files.map((f) => (
            <div
              key={f.id}
              className="flex items-center gap-3 p-3 rounded-lg border bg-card"
            >
              <FileText className="w-8 h-8 text-brand-purple shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{f.name}</p>
                <DocumentUploadProgress file={f} />
              </div>
              {f.status === "done" || f.status === "error" ? (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => removeFile(f.id)}
                >
                  <X className="w-4 h-4" />
                </Button>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
