import { cn } from "@/lib/utils";

export function BrandGradient({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("relative overflow-hidden", className)}>
      <div className="absolute inset-0 brand-gradient opacity-10" />
      <div className="relative z-10">{children}</div>
    </div>
  );
}
