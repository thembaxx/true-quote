"use client";

import { CountUp } from "@/components/ui/CountUp";
import { formatZar } from "@/lib/engine/money";
import type { TurnSummary } from "@/lib/turn-summary";

const countFormat = (value: number) => String(Math.round(value));

/**
 * The three figures the reference desk puts above the comparison: the lowest
 * price, the average, and how many options answered. Every one is copied from
 * the verified turn summary; none is derived in the browser.
 */
export function StatRow({ summary }: { summary: TurnSummary }) {
  const stats = [
    {
      label: "Lowest",
      value: summary.headlineZar,
      format: formatZar,
      note: summary.cadence,
    },
    {
      label: "Average",
      value: summary.averageZar,
      format: formatZar,
      note: `across ${summary.count}`,
    },
    {
      label: "Options",
      value: summary.count,
      format: countFormat,
      note: summary.source,
    },
  ];

  return (
    <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
      {stats.map((stat, index) => (
        <div
          key={stat.label}
          data-spotlight=""
          style={{ animationDelay: `${index * 70}ms` }}
          className="spotlight desk-up flex min-w-0 flex-col gap-1.5 overflow-hidden rounded-card border border-line bg-surface px-3 py-2.5 shadow-rest sm:px-4 sm:py-3"
        >
          <p className="font-mono text-micro uppercase tracking-[0.12em] text-ink-subtle">
            {stat.label}
          </p>
          <CountUp
            value={stat.value}
            format={stat.format}
            className="figure block truncate text-[1.4rem] font-semibold leading-none text-ink sm:text-[1.85rem]"
          />
          <p className="text-caption leading-snug text-ink-muted">
            {stat.note}
          </p>
        </div>
      ))}
    </div>
  );
}
