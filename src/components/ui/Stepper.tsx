"use client";

import { Minus, Plus } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { press, spring } from "@/lib/motion";

/**
 * Discrete counts (adults, children, visits a year) as a stepper, not a
 * slider: one tap is one exact value, with no thumb dragging between counts.
 */
export function Stepper({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format = (v) => String(v),
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  format?: (value: number) => string;
}) {
  const text = format(value);
  const buttonClass =
    "inline-flex size-11 shrink-0 items-center justify-center rounded-control border border-edge bg-surface text-ink transition-colors duration-short hover:border-accent hover:text-accent disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

  return (
    <div className="flex flex-col gap-1">
      <span className="text-caption text-ink-subtle">{label}</span>
      <div className="flex items-center gap-2">
        <motion.button
          type="button"
          aria-label={`Decrease ${label.toLowerCase()}`}
          disabled={value <= min}
          onClick={() => onChange(Math.max(min, value - step))}
          whileTap={press}
          transition={spring.snappy}
          className={buttonClass}
        >
          <Minus aria-hidden className="size-4" weight="bold" />
        </motion.button>
        <output
          aria-live="polite"
          className="figure min-w-0 flex-1 text-center text-figure-row font-semibold text-ink"
        >
          {text}
        </output>
        <motion.button
          type="button"
          aria-label={`Increase ${label.toLowerCase()}`}
          disabled={value >= max}
          onClick={() => onChange(Math.min(max, value + step))}
          whileTap={press}
          transition={spring.snappy}
          className={buttonClass}
        >
          <Plus aria-hidden className="size-4" weight="bold" />
        </motion.button>
      </div>
    </div>
  );
}
