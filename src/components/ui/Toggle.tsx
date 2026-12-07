"use client";

import { useId, type ReactNode } from "react";
import * as Switch from "@radix-ui/react-switch";
import { motion } from "motion/react";
import { spring } from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * A quiet physical switch on the Radix switch behaviour. The track inks in
 * when checked, the thumb glides with spring physics, and the label text and
 * description stay in the row so the whole row toggles.
 */
export function Toggle({
  checked,
  onChange,
  label,
  description,
  trailing,
  disabled = false,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: ReactNode;
  description?: ReactNode;
  /** Content revealed to the right of the label, e.g. a status word. */
  trailing?: ReactNode;
  /** A recorded decision is final; the switch stays readable but cannot change. */
  disabled?: boolean;
}) {
  const labelId = useId();
  const descriptionId = useId();

  return (
    <div
      data-toggle=""
      onClick={() => {
        if (!disabled) onChange(!checked);
      }}
      className={cn(
        "group/toggle flex min-h-11 w-full items-center gap-3 rounded-control text-left focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-accent",
        disabled ? "cursor-not-allowed opacity-70" : "cursor-pointer",
      )}
    >
      <span className="min-w-0 flex-1">
        <span id={labelId} className="block text-callout font-medium text-ink">
          {label}
        </span>
        {description && (
          <span id={descriptionId} className="mt-0.5 block text-footnote text-ink-subtle">
            {description}
          </span>
        )}
      </span>
      {trailing && (
        <span className="shrink-0 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">
          {trailing}
        </span>
      )}
      <Switch.Root
        checked={checked}
        disabled={disabled}
        onCheckedChange={(next) => {
          if (!disabled) onChange(Boolean(next));
        }}
        onClick={(event) => event.stopPropagation()}
        aria-labelledby={labelId}
        aria-describedby={description ? descriptionId : undefined}
        className={cn(
          "relative inline-flex h-8 w-12 shrink-0 items-center rounded-full border p-[3px] transition-colors duration-micro ease-ui focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
          checked
            ? "justify-end border-accent-fill bg-accent-fill"
            : "justify-start border-line-strong bg-muted group-hover/toggle:border-ink-subtle/60",
        )}
      >
        <Switch.Thumb asChild>
          <motion.span
            layout
            transition={spring.snappy}
            className={cn(
              "block size-6 rounded-full shadow-[0_1px_3px_rgb(23_22_15/0.28)] transition-[width,background-color] duration-150",
              !disabled && "group-active/toggle:w-7",
              checked ? "bg-on-accent" : "bg-surface",
            )}
          />
        </Switch.Thumb>
      </Switch.Root>
    </div>
  );
}
