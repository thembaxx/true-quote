"use client";

import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@ui-sdk/react/segmented-control";

export interface SegmentOption<V extends string> {
  value: V;
  label: string;
}

/**
 * A row of two or three mutually exclusive choices with an indicator that
 * slides to the checked item. Works like a radio group: one value, a single
 * tab stop, arrow keys to move.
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
    <SegmentedControl
      aria-label={label}
      value={value}
      onValueChange={(next) => {
        if (next !== null) onValueChange(next as V);
      }}
      className={`inline-flex min-h-11 items-center gap-0.5 rounded-control border border-line bg-muted p-0.5 ${className}`}
    >
      <SegmentedControlIndicator
        className="absolute -z-10 rounded-[3px] bg-surface opacity-0 shadow-rest transition-[top,left,width,height] duration-short ease-inout data-[activation-direction=none]:transition-none data-[visible]:opacity-100"
      />
      {options.map((option) => (
        <SegmentedControlItem
          key={option.value}
          value={option.value}
          className="inline-flex min-h-11 items-center justify-center rounded-[3px] px-3.5 text-footnote font-semibold text-ink-muted transition-colors duration-micro ease-ui data-checked:bg-transparent data-checked:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {option.label}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );
}