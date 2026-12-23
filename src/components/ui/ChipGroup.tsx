"use client";
import { cn } from "@/lib/utils";

export interface ChipOption {
  value: number;
  label: string;
  /** Spoken name when the visible label is a bare number ("12" reads as "12 visits"). */
  ariaLabel?: string;
}
/**
 * A wrapping row of mutually exclusive preset choices (repayment terms, GP
 * visit counts) for the inline adjustments: the offered slot pattern, where
 * every chip is a value the engine prices. Buttons carry aria-pressed so
 * the selected chip reads as state, not just colour, and every chip is a
 * 44px target on its own tab stop.
 */
export function ChipGroup({
  label,
  value,
  options,
  onChange,
}: {
  /** Group name for assistive tech, e.g. "Repayment term". */
  label: string;
  value: number;
  options: readonly ChipOption[];
  onChange: (value: number) => void;
}) {
  if (options.length === 0) return null;
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            aria-label={option.ariaLabel}
            onClick={() => onChange(option.value)}
            className={cn(
              "inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border px-3.5 text-callout tabular-nums transition-[background-color,border-color,color] duration-micro ease-strong-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:scale-[0.97]",
              selected
                ? "border-verify bg-verify-soft font-semibold text-ink"
                : "border-line bg-shell text-ink-muted [@media(hover:hover)_and_(pointer:fine)]:hover:border-line-strong hover:text-ink",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
