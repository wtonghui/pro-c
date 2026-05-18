import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export function LoadingSpinner({ className, size = "default" }: { className?: string; size?: "sm" | "default" | "lg" }) {
  const sizeClasses = { sm: "w-4 h-4", default: "w-8 h-8", lg: "w-12 h-12" };
  return (
    <div className={cn("flex items-center justify-center py-8", className)}>
      <Loader2 className={cn("animate-spin text-brand-purple", sizeClasses[size])} />
    </div>
  );
}
