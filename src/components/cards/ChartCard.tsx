"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { useDeckEntranceDelay, useDeckLayoutTransitions } from "@/components/deck-context";
import { formatZar } from "@/lib/engine/money";
import { keepMoneyTogether } from "@/lib/keep-money";
import {
  cardEntranceAnimate,
  cardEntranceInitial,
  cardEntranceTransition,
  cardExit,
  duration,
  ease,
  spring,
  staggerDelay,
} from "@/lib/motion";


export interface ChartPoint {
  label: string;
  valueZar: number;
}

const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Evenly spaced indices into the full series, endpoints kept. Thinning only
 * ever picks points the tool returned — never interpolates — so every bar
 * the person can tap still shows a figure the rate table produced; the
 * full series stays in the sr-only list below.
 */
function pickEvenlyIndices(length: number, max: number): number[] {
  if (length <= max) return Array.from({ length }, (_, index) => index);
  const picked = new Set<number>();
  for (let i = 0; i < max; i += 1) {
    picked.add(Math.round((i * (length - 1)) / (max - 1)));
  }
  return [...picked].sort((a, b) => a - b);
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
  const arriveDelay = useDeckEntranceDelay();
  // Wide-grid filtering/reordering glides this card; see OfferCardShell.
  const wideGrid = useDeckLayoutTransitions();
  const layoutTransitions = wideGrid && !reduce;
  const [selected, setSelected] = useState<number | null>(null);
  // Bars are tap targets, so their count follows the card's measured width:
  // at most one bar per 44px (a 31-point home-loan trend on a phone card
  // would otherwise shrink each target to ~10px). The thinned set is
  // recomputed as the card resizes; selection stores the index into the
  // full series, so it survives thinning unchanged.
  const chartRef = useRef<HTMLDivElement>(null);
  const [tapMax, setTapMax] = useState(8);
  useIsomorphicLayoutEffect(() => {
    const node = chartRef.current;
    if (!node) return;
    const measure = () => {
      const width = node.clientWidth;
      if (width <= 0) return;
      const next = Math.min(36, Math.max(2, Math.floor(width / 44)));
      setTapMax((prev) => (prev === next ? prev : next));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const visibleIndices = useMemo(
    () => pickEvenlyIndices(points.length, tapMax),
    [points.length, tapMax],
  );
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
    <motion.article
      data-surface="card"
      data-entrance-delay={arriveDelay}
      layout={layoutTransitions}
      exit={wideGrid ? cardExit(reduce) : undefined}
      initial={cardEntranceInitial(reduce)}
      animate={cardEntranceAnimate(reduce)}
      transition={cardEntranceTransition(arriveDelay, reduce, layoutTransitions)}
      className="squircle flex flex-col gap-3 rounded-card border border-line bg-shell p-4 shadow-rest"
    >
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

      <div ref={chartRef}>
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
            {visibleIndices.map((index) => {
              const point = points[index];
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
                      delay: arriveDelay + staggerDelay(index),
                      opacity: { duration: duration.short, ease: ease.out },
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
                        delay: arriveDelay + staggerDelay(index),
                        opacity: { duration: duration.short, ease: ease.out },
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
        {/* Endpoint figures render at their verified values: the bars
            carry the motion, and counting the axis labels in would
            paint intermediate rand values the series never priced. */}
        <div className="mt-2 flex items-baseline justify-between gap-3 text-caption tabular-nums text-ink-muted">
          <span>
            {first.label} · {formatZar(first.valueZar)}
          </span>
          <span>
            {last.label} · {formatZar(last.valueZar)}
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
    </motion.article>
  );
}
