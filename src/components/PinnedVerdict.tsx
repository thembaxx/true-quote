"use client";

import { ArrowUpRight, SlidersHorizontal } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { Figure } from "@/components/ui/Figure";
import { formatZar } from "@/lib/engine/money";
import { press, spring } from "@/lib/motion";
import type { TurnSummary } from "@/lib/turn-summary";

function shortHeadlineLabel(label: string) {
  return label
    .replace("Cheapest annual cost of care", "Cheapest annual care")
    .replace("Cheapest annual premium", "Cheapest")
    .replace("Cheapest-line household total", "Household floor")
    .replace("Expected annual care gap", "Annual care gap")
    .replace("Lowest cost of credit", "Lowest credit cost");
}

/**
 * The verdict that stays in reach: one crisp 44px pill above the composer
 * (Link pill treatment, matching the floating desk header). Clicking the
 * verdict smoothly jumps back to the turn; the figure rolls live.
 */
export function PinnedVerdict({
  summary,
  onWhatIf,
  onJump,
}: {
  summary: TurnSummary;
  onWhatIf?: () => void;
  onJump: () => void;
}) {
  return (
    <div
      data-material="surface"
      className="relative z-30 flex min-h-11 items-center gap-3 rounded-full border border-line/60 bg-shell/92 px-3.5 shadow-link-widget backdrop-blur-md"
    >
      <motion.button
        type="button"
        onClick={onJump}
        whileTap={press}
        transition={spring.snappy}
        className="group flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-full text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <span className="truncate text-caption font-medium text-ink-muted transition-colors group-hover:text-ink">
          <span className="min-[480px]:hidden">{shortHeadlineLabel(summary.headlineLabel)}</span>
          <span className="hidden min-[480px]:inline">{summary.headlineLabel}</span>
        </span>
        <Figure value={formatZar(summary.headlineZar)} size="row" className="shrink-0 text-ink" />
        <span className="shrink-0 text-caption text-ink-muted">{summary.cadence}</span>
        {/* The basis travels with the figure: a pinned number never floats
            free of what it includes. Truncated on narrow widths; the full
            basis sits in the turn and in this button's accessible name. */}
        <span className="hidden min-w-0 truncate text-caption text-ink-subtle lg:inline">
          · {summary.basis}
        </span>
        <ArrowUpRight
          aria-hidden
          className="ml-auto hidden size-3.5 shrink-0 text-ink-subtle transition-transform duration-short group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink sm:inline"
        />
      </motion.button>

      {onWhatIf && (
        <motion.button
          type="button"
          onClick={onWhatIf}
          whileTap={press}
          transition={spring.snappy}
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 border-l border-line pl-3 text-caption font-semibold text-ink-muted transition-colors duration-short hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <SlidersHorizontal aria-hidden className="size-4" />
          What if
        </motion.button>
      )}
    </div>
  );
}
