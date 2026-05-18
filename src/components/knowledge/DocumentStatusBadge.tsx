"use client";

import { Badge } from "@/components/ui/badge";

const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  PENDING: { label: "待处理", variant: "secondary" },
  PROCESSING: { label: "处理中", variant: "outline" },
  READY: { label: "已就绪", variant: "default" },
  FAILED: { label: "失败", variant: "destructive" },
};

export function DocumentStatusBadge({ status }: { status: string }) {
  const config = statusConfig[status] || { label: status, variant: "secondary" as const };
  return <Badge variant={config.variant}>{config.label}</Badge>;
}
