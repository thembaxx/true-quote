"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { useDeckEntranceDelay, useDeckLayoutTransitions } from "@/components/deck-context";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { useBarsSettled } from "@/components/streaming-context";
import { usePauseOffscreen } from "@/lib/use-pause-offscreen";
import { triggerHaptic } from "@/lib/haptics";
import { formatZar } from "@/lib/engine/money";
import { keepMoneyTogether } from "@/lib/keep-money";
import {
  SPRING_TACTILE,
  cardEntranceAnimate,
  cardEntranceInitial,
  cardEntranceTransition,
  cardExit,
  duration,
  ease,
} from "@/lib/motion";

export interface ChartPoint {
  label: string;
  valueZar: number;
}

const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Evenly spaced indices into the full series, endpoints kept. Thinning only
 * ever picks points the tool returned, never interpolates, so every bar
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
 * bars animate smoothly via compositor transforms and the full series stays
 * available to assistive tech as a list.
 */
export function ChartCard({
  title = "Balance over time",
  subtitle,
  seriesLabel,
  points,
  caption,
  comparisonPoints,
  comparisonLabel,
  threshold,
  showEndpoint = false,
}: {
  title?: string;
  subtitle?: string;
  seriesLabel?: string;
  points: ChartPoint[];
  caption?: string;
  comparisonPoints?: ChartPoint[];
  comparisonLabel?: string;
  threshold?: ChartPoint;
  showEndpoint?: boolean;
}) {
  const reduce = useAppReducedMotion();
  const settled = useBarsSettled();
  const arriveDelay = useDeckEntranceDelay();
  const wideGrid = useDeckLayoutTransitions();
  const layoutTransitions = wideGrid && !reduce;
  const [selected, setSelected] = useState<number | null>(null);
  const chartRef = useRef<HTMLDivElement>(null);
  const plotRef = useRef<HTMLDivElement>(null);
  const scrubbingRef = useRef(false);
  const paused = usePauseOffscreen(chartRef);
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
    threshold?.valueZar ?? 0,
    ...points.map((point) => point.valueZar),
    ...(comparison ? comparison.map((point) => point.valueZar) : []),
    1,
  );
  const first = points[0];
  const last = points[points.length - 1];
  const totalDelta = last.valueZar - first.valueZar;
  const barHeight = (valueZar: number) => Math.max((valueZar / max) * 100, valueZar > 0 ? 2 : 0);
  const selectedPoint =
    selected !== null && selected >= 0 && selected < points.length ? points[selected] : undefined;
  const selectedOther = selectedPoint ? comparison?.[selected as number] : undefined;
  const selectedText = selectedPoint
    ? `${selectedPoint.label}: ${formatZar(selectedPoint.valueZar)}` +
      (selectedOther
        ? `, ${comparisonLabel ?? "Comparison"} ${formatZar(selectedOther.valueZar)}`
        : "")
    : "Tap or focus a bar for its value.";
  const barTransition = paused || reduce ? { duration: 0 } : SPRING_TACTILE;
  const selectedBar = selected === null ? -1 : visibleIndices.indexOf(selected);
  const scrubFromClientX = (clientX: number) => {
    const plot = plotRef.current;
    if (!plot) return;
    const rect = plot.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const slot = Math.min(visibleIndices.length - 1, Math.floor(ratio * visibleIndices.length));
    const nextIndex = visibleIndices[slot];
    if (selected === nextIndex) return;
    triggerHaptic("tick");
    setSelected(nextIndex);
  };
  const cursorLeftPct =
    selectedBar >= 0 ? ((selectedBar + 0.5) / visibleIndices.length) * 100 : null;

  return (
    <motion.article
      data-surface="card"
      data-entrance-delay={arriveDelay}
      layout={layoutTransitions}
      exit={wideGrid ? cardExit(reduce) : undefined}
      initial={cardEntranceInitial(reduce)}
      animate={cardEntranceAnimate(reduce)}
      transition={cardEntranceTransition(arriveDelay, reduce, layoutTransitions)}
      className="flex min-w-0 flex-col gap-3 py-4 [overflow-wrap:anywhere]"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-body font-semibold text-ink">{title}</h3>
          {subtitle && (
            <p className="mt-1 text-footnote text-ink-muted">{keepMoneyTogether(subtitle)}</p>
          )}
          {seriesLabel && <p className="mt-1 text-caption text-ink-subtle">{seriesLabel}</p>}
        </div>
        {totalDelta !== 0 && (
          <p className="max-w-full text-body font-semibold tabular-nums text-accent">
            {totalDelta < 0 ? "-" : "+"}
            {formatZar(Math.abs(totalDelta))}
            <span className="block text-micro font-normal text-ink-subtle">
              {first.label} to {last.label}
            </span>
          </p>
        )}
      </div>

      <p
        role="status"
        className="min-h-11 rounded-control bg-accent-soft px-3 py-2 text-body tabular-nums text-ink"
      >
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
            ref={plotRef}
            role="group"
            aria-label={`${title}: ${first.label} ${formatZar(first.valueZar)} to ${last.label} ${formatZar(last.valueZar)}`}
            className="absolute inset-0 flex touch-pan-y items-end"
            onPointerDown={(event) => {
              if (!event.isPrimary || event.pointerType === "mouse") return;
              scrubbingRef.current = true;
              event.currentTarget.setPointerCapture?.(event.pointerId);
              scrubFromClientX(event.clientX);
            }}
            onPointerMove={(event) => {
              if (!scrubbingRef.current) return;
              scrubFromClientX(event.clientX);
            }}
            onPointerUp={() => {
              scrubbingRef.current = false;
            }}
            onPointerCancel={() => {
              scrubbingRef.current = false;
            }}
          >
            {cursorLeftPct !== null && (
              <span
                aria-hidden
                className="pointer-events-none absolute inset-y-0 z-10 w-px bg-ink/35"
                style={{ left: `${cursorLeftPct}%` }}
              />
            )}
            {visibleIndices.map((index) => {
              const point = points[index];
              const other = comparison?.[index];
              const isSelected = selected === index;
              const barOpacity = selectedBar < 0 || isSelected ? 1 : 0.65;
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
                  className="flex min-w-0 flex-1 origin-bottom cursor-pointer items-end gap-0.5 self-stretch rounded-t-xs px-0.5 transition-transform duration-micro ease-ui active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <motion.span
                    aria-hidden
                    className={`relative min-w-0 flex-1 origin-bottom rounded-t-xs ${
                      isSelected ? "bg-ink" : "bg-accent"
                    } ${
                      showEndpoint && index === points.length - 1
                        ? "after:absolute after:-top-1 after:left-1/2 after:size-2 after:-translate-x-1/2 after:rounded-full after:bg-ink after:ring-2 after:ring-shell"
                        : ""
                    }`}
                    style={{ height: `${barHeight(point.valueZar)}%` }}
                    initial={false}
                    animate={{ opacity: barOpacity, scaleY: settled ? 1 : 0 }}
                    transition={{
                      opacity: { duration: reduce ? 0 : duration.micro, ease: ease.out },
                      scaleY: barTransition,
                    }}
                  />
                  {other && (
                    <motion.span
                      aria-hidden
                      className="min-w-0 flex-1 origin-bottom rounded-t-xs bg-catch/70"
                      style={{ height: `${barHeight(other.valueZar)}%` }}
                      initial={false}
                      animate={{ opacity: barOpacity, scaleY: settled ? 1 : 0 }}
                      transition={{
                        opacity: { duration: reduce ? 0 : duration.micro, ease: ease.out },
                        scaleY: barTransition,
                      }}
                    />
                  )}
                </button>
              );
            })}
          </div>
          {threshold && (
            <div
              data-chart-threshold=""
              aria-hidden
              className="pointer-events-none absolute inset-x-0 border-t border-dashed border-ink"
              style={{ bottom: `${(100 * threshold.valueZar) / max}%` }}
            />
          )}
        </div>
        {threshold && (
          <p className="mt-2 text-ink-muted">
            {threshold.label}, {formatZar(threshold.valueZar)}
          </p>
        )}
        {comparison && (
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-ink-muted">
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden className="inline-block size-2.5 rounded-xs bg-accent" />
              {seriesLabel ?? "Outstanding balance"}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden className="inline-block size-2.5 rounded-xs bg-catch/70" />
              {comparisonLabel ?? "Comparison"}
            </span>
          </p>
        )}
        <div className="mt-1 flex items-center gap-3">
          <input
            type="range"
            data-chart-scrubber=""
            min={0}
            max={points.length - 1}
            step={1}
            value={selected ?? points.length - 1}
            aria-label={`${title} scrubber`}
            aria-valuetext={
              selectedPoint ? selectedText : `${last.label}: ${formatZar(last.valueZar)}`
            }
            onChange={(event) => setSelected(Number(event.target.value))}
            className="min-h-11 w-full cursor-pointer accent-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          />
        </div>
        <div className="mt-1 flex items-baseline justify-between gap-3 text-caption tabular-nums text-ink-muted">
          <span>
            {first.label}, {formatZar(first.valueZar)}
          </span>
          <span>
            {last.label}, {formatZar(last.valueZar)}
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
