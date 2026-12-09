"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Card } from "@/components/ui/Card";
import { formatZar } from "@/lib/engine/money";
import { keepMoneyTogether } from "@/lib/keep-money";
import { duration, spring } from "@/lib/motion";
import { CountUp } from "@/components/ui/CountUp";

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
  const [selected, setSelected] = useState<number | null>(null);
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
  const selectedPoint =
    selected !== null && selected >= 0 && selected < points.length ? points[selected] : undefined;
  const selectedOther = selectedPoint ? comparison?.[selected as number] : undefined;
  const selectedText = selectedPoint
    ? `${selectedPoint.label}: ${formatZar(selectedPoint.valueZar)}` +
      (selectedOther
        ? ` · ${comparisonLabel ?? "Comparison"} ${formatZar(selectedOther.valueZar)}`
        : "")
    : "Tap or focus a bar for its value.";

  return (
    <Card as="article" className="flex flex-col gap-3 p-4">
      <div>
        <h3 className="text-callout font-semibold leading-snug text-ink">{title}</h3>
        {subtitle && (
          <p className="mt-1 text-footnote text-ink-muted">{keepMoneyTogether(subtitle)}</p>
        )}
        {seriesLabel && <p className="mt-1 text-caption text-ink-subtle">{seriesLabel}</p>}
      </div>

      <p role="status" className="min-h-5 text-caption tabular-nums text-ink-muted">
        {selectedText}
      </p>

      <div>
        <div className="relative h-40">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 flex flex-col justify-between"
          >
            {[0, 1, 2, 3].map((line) => (
              <span key={line} className="border-t border-dotted border-line-strong/70" />
            ))}
          </div>
          <div
            role="group"
            aria-label={`${title}: ${first.label} ${formatZar(first.valueZar)} to ${last.label} ${formatZar(last.valueZar)}`}
            className="absolute inset-0 flex items-end gap-1"
          >
            {points.map((point, index) => {
              const other = comparison?.[index];
              const isSelected = selected === index;
              const barOpacity = selected === null || isSelected ? 1 : 0.45;
              return (
                <button
                  key={`${point.label}-${index}`}
                  type="button"
                  aria-pressed={isSelected}
                  aria-label={
                    `${point.label}: ${formatZar(point.valueZar)}` +
                    (other
                      ? `; ${comparisonLabel ?? "comparison"} ${formatZar(other.valueZar)}`
                      : "")
                  }
                  onClick={() => setSelected(index)}
                  onFocus={() => setSelected(index)}
                  className="flex min-w-0 flex-1 cursor-pointer items-end gap-0.5 self-stretch rounded-t-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <motion.span
                    aria-hidden
                    className="min-w-0 flex-1 rounded-t-xs bg-accent-fill"
                    style={{ height: `${barHeight(point.valueZar)}%`, transformOrigin: "bottom" }}
                    initial={reduce ? { opacity: 0 } : { scaleY: 0, opacity: 0.4 }}
                    animate={reduce ? { opacity: barOpacity } : { scaleY: 1, opacity: barOpacity }}
                    transition={{
                      ...spring.gentle,
                      delay: Math.min(index * 0.03, 0.5),
                      opacity: { duration: duration.short },
                    }}
                  />
                  {other && (
                    <motion.span
                      aria-hidden
                      className="min-w-0 flex-1 rounded-t-xs bg-warn/70"
                      style={{ height: `${barHeight(other.valueZar)}%`, transformOrigin: "bottom" }}
                      initial={reduce ? { opacity: 0 } : { scaleY: 0, opacity: 0.4 }}
                      animate={
                        reduce ? { opacity: barOpacity } : { scaleY: 1, opacity: barOpacity }
                      }
                      transition={{
                        ...spring.gentle,
                        delay: Math.min(index * 0.03, 0.5),
                        opacity: { duration: duration.short },
                      }}
                    />
                  )}
                </button>
              );
            })}
          </div>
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
            {first.label} · <CountUp value={first.valueZar} format={formatZar} duration={560} />
          </span>
          <span>
            {last.label} · <CountUp value={last.valueZar} format={formatZar} duration={560} />
          </span>
        </div>
        {caption && (
          <p className="mt-2 border-t border-line/70 pt-2 text-footnote text-ink-subtle">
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
