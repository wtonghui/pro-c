"use client";

import { useState, useCallback, useRef } from "react";

interface UploadState {
  id: string;
  name: string;
  progress: number;
  stage: string;
  stagePercent: number;
  status: "idle" | "uploading" | "processing" | "done" | "error";
  error?: string;
  docId?: string;
}

export function useUploadProgress() {
  const [uploads, setUploads] = useState<UploadState[]>([]);

  const uploadFile = useCallback(
    (file: File, knowledgeBaseId: string) => {
      const uploadId = crypto.randomUUID();

      setUploads((prev) => [
        ...prev,
        {
          id: uploadId,
          name: file.name,
          progress: 0,
          stage: "uploading",
          stagePercent: 0,
          status: "uploading",
        },
      ]);

      const formData = new FormData();
      formData.append("file", file);
      formData.append("knowledgeBaseId", knowledgeBaseId);

      const xhr = new XMLHttpRequest();

      xhr.upload.addEventListener("progress", (e) => {
        if (e.lengthComputable) {
          setUploads((prev) =>
            prev.map((u) =>
              u.id === uploadId
                ? { ...u, progress: Math.round((e.loaded / e.total) * 100) }
                : u
            )
          );
        }
      });

      xhr.addEventListener("load", () => {
        if (xhr.status === 201) {
          const { document } = JSON.parse(xhr.responseText);
          setUploads((prev) =>
            prev.map((u) =>
              u.id === uploadId
                ? { ...u, docId: document.id, status: "processing", stage: "parsing", stagePercent: 0 }
                : u
            )
          );

          const es = new EventSource(`/api/documents/${document.id}/progress`);
          es.addEventListener("progress", (e) => {
            const { stage, percent } = JSON.parse(e.data);
            setUploads((prev) =>
              prev.map((u) =>
                u.docId === document.id
                  ? { ...u, stage, stagePercent: percent }
                  : u
              )
            );
          });
          es.addEventListener("done", () => {
            setUploads((prev) =>
              prev.map((u) =>
                u.docId === document.id ? { ...u, status: "done", stagePercent: 100 } : u
              )
            );
            es.close();
          });
          es.addEventListener("failed", () => {
            setUploads((prev) =>
              prev.map((u) =>
                u.docId === document.id ? { ...u, status: "error", error: "处理失败" } : u
              )
            );
            es.close();
          });
        } else {
          setUploads((prev) =>
            prev.map((u) =>
              u.id === uploadId ? { ...u, status: "error", error: "上传失败" } : u
            )
          );
        }
      });

      xhr.addEventListener("error", () => {
        setUploads((prev) =>
          prev.map((u) =>
            u.id === uploadId ? { ...u, status: "error", error: "网络错误" } : u
          )
        );
      });

      xhr.open("POST", "/api/documents/upload");
      xhr.send(formData);
    },
    []
  );

  return { uploads, uploadFile, setUploads };
}
