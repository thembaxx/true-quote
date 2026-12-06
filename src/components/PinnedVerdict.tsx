"use client";

import { useEffect, useId, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CaretDown, SlidersHorizontal } from "@phosphor-icons/react";
import { formatZar } from "@/lib/engine/money";
import { ease } from "@/lib/motion";
import type { TurnSummary } from "@/lib/turn-summary";

/**
 * The verdict that stays in reach: a fixed 56px bar above the composer. It
 * expands upward instead of moving the page, so the figure is always in the
 * same place whether the detail is open or closed.
 */
/** The 56px bar has room for one short line at 320px; the expanded panel keeps the full label. */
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
  const [open, setOpen] = useState(false);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="relative z-30">
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={panelId}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18, ease: ease.out }}
            className="absolute inset-x-0 bottom-full max-h-[min(58dvh,30rem)] overflow-y-auto border-t border-line bg-surface-raised px-4 pb-4 pt-3 shadow-[0_-10px_30px_rgb(0_0_0/0.08)] sm:px-5"
          >
            <dl className="flex flex-col gap-2.5 text-footnote">
              <div className="flex items-start justify-between gap-4">
                <dt className="text-ink-muted">{summary.headlineLabel}</dt>
                <dd className="figure text-right text-callout font-semibold text-ink">
                  {formatZar(summary.headlineZar)} {summary.cadence}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4 border-t border-line pt-2.5">
                <dt className="shrink-0 text-ink-muted">{summary.countLabel}</dt>
                <dd className="text-right text-ink">{summary.basis}</dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="shrink-0 text-ink-muted">Source</dt>
                <dd className="text-right text-ink">{summary.source}</dd>
              </div>
              {summary.note && (
                <div className="flex items-start justify-between gap-4">
                  <dt className="shrink-0 text-ink-muted">{summary.note.label}</dt>
                  <dd className="figure text-right text-ink">{formatZar(summary.note.zar)}</dd>
                </div>
              )}
              <div className="border-t border-line pt-2.5 text-caption leading-relaxed text-ink-muted">
                <dt className="inline font-semibold text-ink">Final terms: </dt>
                <dd className="inline">
                  indicative only. Underwriting, provider acceptance and an NCA affordability
                  assessment still apply. Nothing here is a bound quote.
                </dd>
              </div>
            </dl>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onJump();
              }}
              className="mt-3 inline-flex min-h-11 items-center rounded-full border border-edge px-4 text-footnote font-semibold text-ink transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              View the full comparison
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex h-14 items-center gap-2 border-t border-line bg-surface-raised pl-3.5 pr-1.5 shadow-[0_-1px_0_rgb(0_0_0/0.02)]">
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls={panelId}
          className="flex min-w-0 flex-1 items-center gap-2 rounded-control text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <span className="min-w-0">
            <span className="block truncate text-caption text-ink-muted">
              <span className="min-[360px]:hidden">{shortHeadlineLabel(summary.headlineLabel)}</span>
              <span className="hidden min-[360px]:inline">{summary.headlineLabel}</span>
            </span>
            <span className="mt-0.5 flex items-baseline gap-1.5 whitespace-nowrap">
              <span className="figure text-[1.375rem] font-semibold leading-none text-ink">
                {formatZar(summary.headlineZar)}
              </span>
              <span className="text-caption text-ink-muted">{summary.cadence}</span>
            </span>
          </span>
          <CaretDown
            aria-hidden
            className={"size-3.5 shrink-0 text-ink-subtle transition-transform duration-short " + (open ? "rotate-180" : "")}
          />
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
    </div>
  );
}
