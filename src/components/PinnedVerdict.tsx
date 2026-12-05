"use client";

import { CaretUp, SlidersHorizontal } from "@phosphor-icons/react";
import { formatZar } from "@/lib/engine/money";
import type { TurnSummary } from "@/lib/turn-summary";

/**
 * The verdict that stays in reach: 56px, above the composer, on every finished
 * comparison. It repeats only the headline the verified turn already showed.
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
    <div className="flex h-14 items-center gap-2 border-t border-line bg-surface-raised pl-3.5 pr-1.5 shadow-[0_-1px_0_rgb(0_0_0/0.02)]">
      <button
        type="button"
        onClick={onJump}
        className="flex min-w-0 flex-1 items-center gap-2 rounded-control text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <span className="min-w-0">
          <span className="block truncate text-caption text-ink-muted">{summary.headlineLabel}</span>
          <span className="mt-0.5 flex items-baseline gap-1.5 whitespace-nowrap">
            <span className="figure text-[1.375rem] font-semibold leading-none text-ink">{formatZar(summary.headlineZar)}</span>
            <span className="text-caption text-ink-muted">{summary.cadence}</span>
          </span>
        </span>
        <CaretUp aria-hidden className="size-3.5 shrink-0 text-ink-subtle" />
      </button>

      {onWhatIf && (
        <button
          type="button"
          onClick={onWhatIf}
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-edge px-3 text-footnote font-semibold text-ink transition-colors duration-short hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <SlidersHorizontal aria-hidden className="size-4 text-ink-muted" />
          What if
        </button>
      )}
    </div>
  );
}
