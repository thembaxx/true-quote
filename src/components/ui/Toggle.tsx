"use client";

import { useId, type ReactNode } from "react";
import * as Switch from "@radix-ui/react-switch";
import { cn } from "@/lib/utils";

/**
 * A quiet physical switch on the Radix switch behaviour. The track inks in
 * when checked, the thumb slides with a short ease, and the label text and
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
        <span id={labelId} className="block text-callout text-ink">
          {label}
        </span>
        {description && (
          <span id={descriptionId} className="mt-0.5 block text-footnote text-ink-subtle">
            {description}
          </span>
        )}
      </span>
      {trailing && <span className="shrink-0 text-footnote text-ink-muted">{trailing}</span>}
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
          "relative inline-flex h-8 w-12 shrink-0 items-center rounded-full border transition-colors duration-micro ease-ui focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
          checked
            ? "border-accent-fill bg-accent-fill"
            : "border-line-strong bg-muted group-hover/toggle:border-ink-subtle/60",
        )}
      >
        <Switch.Thumb className="block size-6 translate-x-1 rounded-full bg-surface shadow-[0_1px_3px_rgb(23_22_15/0.25)] transition-[transform,background-color] duration-short ease-inout data-[state=checked]:translate-x-5 data-[state=checked]:bg-on-accent rtl:-translate-x-1 rtl:data-[state=checked]:-translate-x-5" />
      </Switch.Root>
    </div>
  );
}
