"use client";

import * as RadioGroup from "@radix-ui/react-radio-group";
import { cn } from "@/lib/utils";

export interface SegmentOption<V extends string> {
  value: V;
  label: string;
}

/**
 * A row of two or three mutually exclusive choices. Works like a radio group:
 * one value, a single tab stop, arrow keys to move.
 */
export function Segmented<V extends string>({
  value,
  onValueChange,
  options,
  label,
  className = "",
}: {
  value: V;
  onValueChange: (value: V) => void;
  options: readonly SegmentOption<V>[];
  label: string;
  className?: string;
}) {
  return (
    <RadioGroup.Root
      aria-label={label}
      value={value}
      onValueChange={(next) => onValueChange(next as V)}
      className={cn(
        "inline-flex min-h-11 items-center gap-0.5 rounded-control border border-line bg-muted p-0.5",
        className,
      )}
    >
      {options.map((option) => (
        <RadioGroup.Item
          key={option.value}
          value={option.value}
          className="inline-flex min-h-11 items-center justify-center rounded-[3px] px-3.5 text-footnote font-semibold text-ink-muted transition-colors duration-micro ease-ui data-[state=checked]:bg-surface data-[state=checked]:text-ink data-[state=checked]:shadow-rest focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {option.label}
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}
