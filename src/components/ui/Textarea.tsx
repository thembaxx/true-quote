import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/**
 * The multi-line twin of Input. Height stays with the caller (rows or
 * min-h-*), so a summary box and a notes field can share the same surface
 * without one imposing its size on the other.
 */
export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return (
    <textarea
      className={cn(
        "block min-h-11 w-full rounded-input border border-edge bg-surface-2 px-3 py-2 text-field text-ink placeholder:text-ink-subtle transition-[color,border-color] duration-short ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:border-ink-subtle/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60",
        className,
      )}
      {...props}
    />
  );
}
