"use client";

import { motion } from "motion/react";
import { SlidersHorizontal } from "@phosphor-icons/react";
import { formatZar } from "@/lib/engine/money";
import type { SummaryTone, TurnSummary } from "@/lib/turn-summary";

const EASE = [0.32, 0.72, 0, 1] as const;

const NOTE_TONE: Record<SummaryTone, string> = {
  gain: "text-verify",
  warn: "text-warn",
  neutral: "text-ink",
};

/**
 * The annual schedule, kept in view above the composer. It repeats the turn's cheapest
 * annual figure and names the baseline behind any saving, so the number cannot be read
 * as a discount off a price the rate table never quoted.
 */
export function ComparisonSummaryBar({
  summary,
  live = false,
}: {
  summary: TurnSummary;
  live?: boolean;
}) {
  const note = summary.note;
  const announcement = [
    summary.headlineLabel,
    `${formatZar(summary.headlineZar)} ${summary.cadence}.`,
    note ? `${formatZar(note.zar)} ${note.label}.` : "",
    `${summary.countLabel}.`,
    summary.basis,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <motion.aside
      aria-label="Annual schedule"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: EASE }}
      className="mb-2.5 border-b border-line/70 pb-2.5"
    >
      <p role="status" className="sr-only">
        {announcement}
      </p>

      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
        <div className="min-w-0">
          <div className="flex items-baseline justify-between gap-2">
            <p className="eyebrow text-ink-subtle">{summary.headlineLabel}</p>
            {live && (
              <a
                href="#what-if"
                aria-label="What if: adjust the numbers"
                className="inline-flex min-h-8 min-w-8 shrink-0 items-center justify-center gap-1 rounded-full px-1 text-caption font-medium text-accent transition-colors duration-150 hover:text-accent-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:px-1.5"
              >
                <SlidersHorizontal aria-hidden className="size-3.5" weight="bold" />
                <span className="hidden sm:inline">What if</span>
              </a>
            )}
          </div>
          <p className="mt-1 flex flex-wrap items-baseline gap-x-1.5">
            <span className="figure text-[1.5rem] leading-none text-ink">
              {formatZar(summary.headlineZar)}
            </span>
            <span className="text-caption font-medium text-ink-muted">{summary.cadence}</span>
          </p>
          <p className="mt-1 hidden text-caption text-ink-subtle sm:block">
            {summary.countLabel} · {summary.source}
          </p>
        </div>

        <div className="min-w-0 sm:text-right">
          {note && (
            <p className={`text-control font-medium ${NOTE_TONE[note.tone]}`}>
              {formatZar(note.zar)} {note.label}
            </p>
          )}
          <p className="mt-0.5 hidden text-caption text-ink-subtle sm:block">{summary.basis}</p>
        </div>
      </div>
    </motion.aside>
  );
}
