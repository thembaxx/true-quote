"use client";

import { PencilSimple } from "@phosphor-icons/react";
import { motion } from "motion/react";
import type { AssumptionChip } from "@/lib/assumptions";
import { press, spring } from "@/lib/motion";

/**
 * The inputs a priced turn ran on, stated in the open. It is a receipt, not a
 * warning: every chip is a value an engine used, and Adjust details leads to
 * the place those values can be edited.
 */
export function AssumptionBar({
  chips,
  onChange,
  className = "",
}: {
  chips: readonly AssumptionChip[];
  onChange?: () => void;
  className?: string;
}) {
  if (chips.length === 0) return null;

  return (
    <div
      role="group"
      aria-label="Details used for this comparison"
      className={`flex flex-wrap items-center gap-x-2 gap-y-1 ${className}`}
    >
      <span className="text-caption font-medium text-ink-subtle">Used:</span>
      <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-caption text-ink-muted">
        {chips.map((chip, index) => (
          <span key={chip.key} className="inline-flex items-center gap-2">
            {index > 0 ? (
              <span aria-hidden className="text-ink-subtle">
                ·
              </span>
            ) : null}
            <span>{chip.label}</span>
          </span>
        ))}
      </span>
      {onChange && (
        <motion.button
          type="button"
          onClick={onChange}
          whileTap={press}
          transition={spring.snappy}
          className="inline-flex min-h-11 items-center gap-1 rounded-control px-1.5 text-caption font-medium text-accent transition-[color] duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <PencilSimple aria-hidden className="size-3.5" />
          Adjust details
        </motion.button>
      )}
    </div>
  );
}
