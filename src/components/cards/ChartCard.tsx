"use client";

import { motion, useReducedMotion } from "motion/react";
import { Card } from "@/components/ui/Card";
import { formatZar } from "@/lib/engine/money";
import { keepMoneyTogether } from "@/lib/keep-money";
import { spring } from "@/lib/motion";

export interface ChartPoint {
  label: string;
  valueZar: number;
}

/**
 * A balance-over-time chart. Points come from a tool's balanceTrend series
 * and are checked figure by figure before this renders as verified; the
 * bars only move by transform, and the full series stays available to
 * assistive tech as a list.
 */
export function ChartCard({
  title = "Balance over time",
  subtitle,
  seriesLabel,
  points,
  caption,
  comparisonPoints,
  comparisonLabel,
}: {
  title?: string;
  subtitle?: string;
  seriesLabel?: string;
  points: ChartPoint[];
  caption?: string;
  comparisonPoints?: ChartPoint[];
  comparisonLabel?: string;
}) {
  const reduce = useReducedMotion();
  if (points.length < 2) return null;
  const comparison =
    comparisonPoints && comparisonPoints.length >= 2 ? comparisonPoints : undefined;
  const max = Math.max(
    ...points.map((point) => point.valueZar),
    ...(comparison ? comparison.map((point) => point.valueZar) : []),
    1,
  );
  const first = points[0];
  const last = points[points.length - 1];
  const barHeight = (valueZar: number) => Math.max((valueZar / max) * 100, valueZar > 0 ? 2 : 0);

  return (
    <Card as="article" className="flex flex-col gap-3 p-3">
      <div className="rounded-row bg-inset px-4 py-3.5">
        <h3 className="text-callout font-semibold leading-snug text-ink">{title}</h3>
        {subtitle && (
          <p className="mt-1 text-caption leading-relaxed text-ink-muted">
            {keepMoneyTogether(subtitle)}
          </p>
        )}
        {seriesLabel && (
          <p className="mt-1 text-caption leading-relaxed text-ink-subtle">{seriesLabel}</p>
        )}
      </div>

      <div className="rounded-row bg-inset px-4 py-3.5">
        <div
          role="img"
          aria-label={`${title}: ${first.label} ${formatZar(first.valueZar)} to ${last.label} ${formatZar(last.valueZar)}`}
          className="flex h-40 items-end gap-1"
        >
          {points.map((point, index) => {
            const other = comparison?.[index];
            return (
              <span
                key={`${point.label}-${index}`}
                className="flex min-w-0 flex-1 items-end gap-0.5 self-stretch"
              >
                <motion.span
                  title={
                    comparison
                      ? `${point.label}: ${formatZar(point.valueZar)}`
                      : `${point.label}: ${formatZar(point.valueZar)}`
                  }
                  aria-hidden
                  className="min-w-0 flex-1 rounded-t-xs bg-accent-fill"
                  style={{ height: `${barHeight(point.valueZar)}%`, transformOrigin: "bottom" }}
                  initial={reduce ? { opacity: 0 } : { scaleY: 0, opacity: 0.4 }}
                  animate={reduce ? { opacity: 1 } : { scaleY: 1, opacity: 1 }}
                  transition={{ ...spring.gentle, delay: Math.min(index * 0.03, 0.5) }}
                />
                {other && (
                  <motion.span
                    title={`${other.label}: ${formatZar(other.valueZar)}`}
                    aria-hidden
                    className="min-w-0 flex-1 rounded-t-xs bg-warn/70"
                    style={{ height: `${barHeight(other.valueZar)}%`, transformOrigin: "bottom" }}
                    initial={reduce ? { opacity: 0 } : { scaleY: 0, opacity: 0.4 }}
                    animate={reduce ? { opacity: 1 } : { scaleY: 1, opacity: 1 }}
                    transition={{ ...spring.gentle, delay: Math.min(index * 0.03, 0.5) }}
                  />
                )}
              </span>
            );
          })}
        </div>
        {comparison && (
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-ink-muted">
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden className="inline-block size-2.5 rounded-xs bg-accent-fill" />
              {seriesLabel ?? "Outstanding balance"}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden className="inline-block size-2.5 rounded-xs bg-warn/70" />
              {comparisonLabel ?? "Comparison"}
            </span>
          </p>
        )}
        <div className="mt-2 flex items-baseline justify-between gap-3 text-caption tabular-nums text-ink-muted">
          <span>
            {first.label} · {formatZar(first.valueZar)}
          </span>
          <span>
            {last.label} · {formatZar(last.valueZar)}
          </span>
        </div>
        {caption && (
          <p className="mt-2 border-t border-line/70 pt-2 text-footnote leading-relaxed text-ink-subtle">
            {keepMoneyTogether(caption)}
          </p>
        )}
      </div>

      <ul className="sr-only">
        {points.map((point, index) => (
          <li key={index}>
            {point.label}: {formatZar(point.valueZar)}
            {comparison?.[index]
              ? `; ${comparisonLabel ?? "comparison"} ${formatZar(comparison[index].valueZar)}`
              : ""}
          </li>
        ))}
      </ul>
    </Card>
  );
}
