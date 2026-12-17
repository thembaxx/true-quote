import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/**
 * The desk's one-line field: the same border, surface, focus ring and
 * disabled state as the Select trigger, so text and search fields stop
 * drifting apart class by class. Still a native input underneath.
 */
export function Input({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      className={cn(
        "block min-h-field w-full rounded-input border border-edge bg-surface-2 px-3 text-field text-ink placeholder:text-ink-subtle transition-[color,border-color] duration-short ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:border-ink-subtle/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60",
        className,
      )}
      {...props}
    />
  );
}
