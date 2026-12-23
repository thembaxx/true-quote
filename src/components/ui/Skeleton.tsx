import { cn } from "@/lib/utils";

export function Skeleton({ className = "", ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn("relative min-h-4 overflow-hidden rounded-control bg-muted", className)}
      {...props}
    />
  );
}
