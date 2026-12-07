"use client";

import { SlidersHorizontal } from "@phosphor-icons/react";
import { formatZar } from "@/lib/engine/money";
import type { TurnSummary } from "@/lib/turn-summary";

/**
 * The verdict that stays in reach: one 44px line above the composer. The
 * figure and the jump back to the comparison sit in the same place, so the
 * line never grows into a second reading surface.
 */
function shortHeadlineLabel(label: string) {
  return label
    .replace("Cheapest annual cost of care", "Cheapest annual care")
    .replace("Cheapest annual premium", "Cheapest premium")
    .replace("Household annual total", "Household annual")
    .replace("Expected annual care gap", "Annual care gap")
    .replace("Lowest cost of credit", "Lowest credit cost");
}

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
    <div className="relative z-30 flex min-h-11 items-center gap-3">
      <button
        type="button"
        onClick={onJump}
        className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-control text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <span className="truncate text-caption text-ink-muted">
          <span className="min-[480px]:hidden">{shortHeadlineLabel(summary.headlineLabel)}</span>
          <span className="hidden min-[480px]:inline">{summary.headlineLabel}</span>
        </span>
        <span className="figure shrink-0 text-[1.0625rem] font-semibold leading-none text-ink">
          {formatZar(summary.headlineZar)}
        </span>
        <span className="shrink-0 text-caption text-ink-muted">{summary.cadence}</span>
      </button>

      {onWhatIf && (
        <button
          type="button"
          onClick={onWhatIf}
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 text-caption font-semibold text-ink-muted transition-colors duration-short hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <SlidersHorizontal aria-hidden className="size-4" />
          What if
        </button>
      )}
    </div>
  );
}
