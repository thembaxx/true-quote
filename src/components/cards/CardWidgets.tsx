"use client";

import { useState } from "react";
import { Coins, WarningCircle } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { formatZar } from "@/lib/engine/money";
import type { CoverShares } from "@/components/cards/CardExtras";
import { Figure } from "@/components/ui/Figure";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { useBarsSettled } from "@/components/streaming-context";
import { SPRING_TACTILE, duration, ease, spring } from "@/lib/motion";

/**
 * The widgets an offer card heroes under its figure, resolved by
 * `cardWidgetKinds` from the fields its row carries. Widgets are pure views
 * of props copied from a verified tool row: ratios, shares and marker
 * positions are computed strictly from those numbers, never invented, and a
 * widget with nothing to show renders nothing.
 *
 * Pi Roam generative UI lessons applied:
 * 1. Progressive hydration: bar tracks hold at scaleX(0) while streaming and
 *    settle as soon as typed tool outputs land (`useBarsSettled()`).
 * 2. Compositor-only morphing: fills animate via `transform: scaleX(...)` on
 *    `origin-left` instead of layout-thrashing `width` transitions.
 * 3. Direct client interactivity: tapping a care row or instalment segment
 *    inspects its exact share in place with zero server round-trips.
 */

function WidgetLabel({ children, className = "" }: { children: string; className?: string }) {
  return <p className={`text-micro font-semibold text-ink-muted ${className}`}>{children}</p>;
}

/** Medical aid: what the scheme pays for each kind of care, with interactive tap-to-inspect shortfall. */
export function CoverBars({ cover }: { cover: CoverShares; entranceDelay?: number }) {
  const settled = useBarsSettled();
  const reduce = useAppReducedMotion();
  const [selected, setSelected] = useState<string | null>(null);

  const rows: { label: string; pct: number }[] = [];
  if (cover.gpCoverPct !== undefined) rows.push({ label: "GP", pct: cover.gpCoverPct });
  if (cover.specialistCoverPct !== undefined)
    rows.push({ label: "Specialist", pct: cover.specialistCoverPct });
  if (cover.dayClinicCoverPct !== undefined)
    rows.push({ label: "Day clinic", pct: cover.dayClinicCoverPct });
  if (cover.admissionCoverPct !== undefined)
    rows.push({ label: "Hospital admission", pct: cover.admissionCoverPct });
  if (cover.chronicMedsCoverPct !== undefined)
    rows.push({ label: "Chronic medicine", pct: cover.chronicMedsCoverPct });
  if (rows.length === 0) return null;

  const lowest = rows.reduce((min, row) => (row.pct < min.pct ? row : min), rows[0]);
  const barTransition = reduce ? { duration: 0 } : SPRING_TACTILE;

  return (
    <div className="mt-4 border-t border-line/50 pt-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <WidgetLabel>Scheme pays</WidgetLabel>
        <span className="text-micro text-ink-subtle">Tap a row to inspect gap</span>
      </div>
      <ul className="mt-2 grid gap-1">
        {rows.map((row) => {
          const clamped = Math.min(Math.max(row.pct, 0), 100);
          const gap = Math.max(0, 100 - clamped);
          const isLowest = row.label === lowest.label && lowest.pct < 100;
          const isActive = selected === row.label;
          return (
            <li key={row.label}>
              <button
                type="button"
                aria-pressed={isActive}
                onClick={() => setSelected((current) => (current === row.label ? null : row.label))}
                className={`grid min-h-11 w-full grid-cols-[7.5rem_minmax(0,1fr)_2.75rem] items-center gap-x-2.5 rounded-control px-2 text-left transition-colors duration-micro ease-ui focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  isActive
                    ? "bg-inset"
                    : "[@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset/60"
                }`}
              >
                <span className="min-w-0 whitespace-normal break-words hyphens-auto text-footnote text-ink-muted">
                  <span className={isLowest ? "font-semibold text-ink" : undefined}>
                    {row.label}
                  </span>
                </span>
                <span
                  aria-hidden
                  data-bar-track=""
                  className="relative h-2 min-w-12 overflow-hidden rounded-full bg-inset ring-1 ring-inset ring-line/50"
                >
                  <motion.span
                    className={`block h-full w-full origin-left rounded-full ${
                      clamped >= 100 ? "bg-verify" : isLowest ? "bg-catch" : "bg-ink-subtle"
                    }`}
                    initial={false}
                    animate={{ scaleX: settled ? clamped / 100 : 0 }}
                    transition={barTransition}
                  />
                </span>
                <span className="figure text-right text-footnote font-semibold tabular-nums text-ink">
                  {row.pct}%
                </span>
              </button>
              <AnimatePresence initial={false}>
                {isActive && (
                  <motion.p
                    initial={reduce ? { opacity: 0 } : { opacity: 0, y: -2 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: reduce ? 0 : duration.micro, ease: ease.out }}
                    className="px-2 pb-2 pt-0.5 text-caption tabular-nums text-ink-muted"
                  >
                    Scheme covers <span className="font-semibold text-ink">{clamped}%</span>
                    {gap > 0 ? (
                      <>
                        Your share <span className="font-semibold text-catch">{gap}%</span> (subject
                        to network and benefit rules)
                      </>
                    ) : (
                      <span className="font-semibold text-verify">
                        100% scheme cover (subject to network rules)
                      </span>
                    )}
                  </motion.p>
                )}
              </AnimatePresence>
            </li>
          );
        })}
      </ul>
      <p className="mt-2.5 grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3 border-t border-line/45 pt-2.5 text-footnote">
        <span className="text-ink-muted">Lowest cover</span>
        <span
          className={`font-semibold tabular-nums ${lowest.pct < 100 ? "text-catch" : "text-ink"}`}
        >
          {lowest.label} {lowest.pct}%
        </span>
      </p>
    </div>
  );
}

/** Insurance: the amount the policyholder still pays when claiming, with premium ratio when available. */
export function ExcessSpotlight({
  excessZar,
  annualPremiumZar,
}: {
  excessZar?: number;
  annualPremiumZar?: number;
}) {
  const settled = useBarsSettled();
  const reduce = useAppReducedMotion();
  if (excessZar === undefined) return null;

  const hasPremiumRatio = annualPremiumZar !== undefined && annualPremiumZar > 0 && excessZar > 0;
  const excessPctOfAnnual = hasPremiumRatio
    ? Math.round((excessZar / annualPremiumZar) * 100)
    : undefined;

  return (
    <div className="mt-4 border-t border-line/50 pt-4">
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3">
        <span
          aria-hidden
          className="flex size-9 shrink-0 items-center justify-center rounded-row border border-catch/20 bg-catch-soft/75 dark:border-catch/22 dark:bg-catch-soft/55"
        >
          <WarningCircle weight="fill" className="size-4 text-catch" />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <WidgetLabel>Excess per claim</WidgetLabel>
            <Figure value={formatZar(excessZar)} size="figure" className="shrink-0" />
          </div>
          <p className="mt-1 text-footnote text-ink-muted">You pay this when you claim</p>
        </div>
      </div>
      {hasPremiumRatio && excessPctOfAnnual !== undefined && (
        <div className="mt-3">
          <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-inset">
            <motion.span
              className="block h-full w-full origin-left rounded-full bg-catch"
              initial={false}
              animate={{ scaleX: settled ? Math.min(excessPctOfAnnual / 100, 1) : 0 }}
              transition={reduce ? { duration: 0 } : SPRING_TACTILE}
            />
          </div>
          <p className="mt-1.5 flex flex-wrap justify-between gap-x-3 text-caption tabular-nums text-ink-muted">
            <span>Equal to {excessPctOfAnnual}% of one year&apos;s premium</span>
            <span>Annual {formatZar(annualPremiumZar)}</span>
          </p>
        </div>
      )}
    </div>
  );
}

/** Personal loan: what the monthly total is made of, interactive segment focus. */
export function InstalmentBreakdown({
  instalmentZar,
  serviceFeeZar,
  creditLifeZar,
}: {
  instalmentZar?: number;
  serviceFeeZar?: number;
  creditLifeZar?: number;
  entranceDelay?: number;
}) {
  const settled = useBarsSettled();
  const reduce = useAppReducedMotion();
  const [focused, setFocused] = useState<string | null>(null);

  const segments: { label: string; value: number; barClass: string }[] = [];
  if (instalmentZar !== undefined && instalmentZar > 0)
    segments.push({ label: "Instalment", value: instalmentZar, barClass: "bg-ink" });
  if (serviceFeeZar !== undefined && serviceFeeZar > 0)
    segments.push({ label: "Service fee", value: serviceFeeZar, barClass: "bg-ink-subtle" });
  if (creditLifeZar !== undefined && creditLifeZar > 0)
    segments.push({ label: "Credit life", value: creditLifeZar, barClass: "bg-line-strong" });
  if (segments.length < 2) return null;
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  if (total <= 0) return null;

  const barTransition = reduce ? { duration: 0 } : SPRING_TACTILE;

  return (
    <div className="mt-4 border-t border-line/50 pt-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <WidgetLabel>What the monthly total includes</WidgetLabel>
        <span className="text-micro text-ink-subtle">Tap a part to highlight</span>
      </div>
      <div aria-hidden data-bar-track="" className="mt-2.5 flex h-2.5 gap-0.5">
        {segments.map((segment) => {
          const share = segment.value / total;
          const dimmed = focused !== null && focused !== segment.label;
          return (
            <div
              key={segment.label}
              className="h-full overflow-hidden rounded-full"
              style={{ flexGrow: share, flexBasis: 0 }}
            >
              <motion.span
                className={`block h-full w-full origin-left rounded-full ${segment.barClass} transition-opacity duration-micro ease-ui`}
                style={{ opacity: dimmed ? 0.25 : 1 }}
                initial={false}
                animate={{ scaleX: settled ? 1 : 0 }}
                transition={barTransition}
              />
            </div>
          );
        })}
      </div>
      <ul className="mt-2.5 grid gap-0.5">
        {segments.map((segment) => {
          const isActive = focused === segment.label;
          const dimmed = focused !== null && !isActive;
          return (
            <li key={segment.label}>
              <button
                type="button"
                aria-pressed={isActive}
                onClick={() =>
                  setFocused((current) => (current === segment.label ? null : segment.label))
                }
                className={`grid min-h-11 w-full grid-cols-[auto_minmax(0,1fr)_2.75rem_auto] items-center gap-x-2 rounded-control px-2 text-left text-footnote transition-[background-color,opacity] duration-micro ease-ui focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  isActive
                    ? "bg-inset opacity-100"
                    : dimmed
                      ? "opacity-55 [@media(hover:hover)_and_(pointer:fine)]:hover:opacity-100"
                      : "[@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset/60"
                }`}
              >
                <span
                  aria-hidden
                  className={`size-2.5 shrink-0 rounded-full ${segment.barClass}`}
                />
                <span
                  className={`min-w-0 ${isActive ? "font-semibold text-ink" : "text-ink-muted"}`}
                >
                  {segment.label}
                </span>
                <span className="figure text-right tabular-nums text-ink-subtle">
                  {Math.round((segment.value / total) * 100)}%
                </span>
                <span className="figure text-right font-semibold text-ink">
                  {formatZar(segment.value)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * Credit card opening: the wanted limit marked inside the card's range.
 * Ranges span orders of magnitude, so the marker sits on a log scale
 * between the labelled endpoints.
 */
export function LimitRangeBar({
  minLimitZar,
  maxLimitZar,
  desiredLimitZar,
}: {
  minLimitZar?: number;
  maxLimitZar?: number;
  desiredLimitZar?: number;
  entranceDelay?: number;
}) {
  const settled = useBarsSettled();
  const reduce = useAppReducedMotion();
  if (minLimitZar === undefined || maxLimitZar === undefined || maxLimitZar <= minLimitZar)
    return null;

  const position = (value: number): number => {
    if (minLimitZar > 0 && value > 0) {
      return (
        ((Math.log(value) - Math.log(minLimitZar)) /
          (Math.log(maxLimitZar) - Math.log(minLimitZar))) *
        100
      );
    }
    return ((value - minLimitZar) / (maxLimitZar - minLimitZar)) * 100;
  };

  const markerPct =
    desiredLimitZar === undefined ? null : Math.min(Math.max(position(desiredLimitZar), 0), 100);
  const displayPct = settled && markerPct !== null ? markerPct : 0;
  const showMarkerLabel = settled && markerPct !== null && markerPct >= 4 && markerPct <= 96;
  const barTransition = reduce ? { duration: 0 } : SPRING_TACTILE;

  return (
    <div className="mt-4 border-t border-line/50 pt-4">
      <WidgetLabel>Limit range</WidgetLabel>
      <div
        className="relative mt-9 h-2 rounded-full bg-inset ring-1 ring-inset ring-line/55"
        data-bar-track=""
      >
        {markerPct !== null && (
          <>
            <motion.span
              aria-hidden
              className="absolute inset-y-0 left-0 w-full origin-left rounded-full bg-ink-muted"
              initial={false}
              animate={{ scaleX: displayPct / 100 }}
              transition={barTransition}
            />
            {showMarkerLabel && (
              <motion.span
                aria-hidden
                initial={reduce ? { opacity: 0 } : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={spring.snappy}
                className="absolute -top-8 -translate-x-1/2 whitespace-nowrap rounded-control border border-line bg-shell px-2 py-0.5 text-caption font-semibold tabular-nums text-ink shadow-lift"
                style={{ left: `clamp(2.5rem, ${markerPct}%, calc(100% - 2.5rem))` }}
              >
                {formatZar(desiredLimitZar as number)}
              </motion.span>
            )}
            <motion.span
              aria-hidden
              className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-ink bg-shell"
              initial={false}
              animate={{ left: `${displayPct}%` }}
              transition={barTransition}
            />
          </>
        )}
      </div>
      <div className="mt-2 flex items-baseline justify-between text-footnote tabular-nums text-ink-muted">
        <span>{formatZar(minLimitZar)}</span>
        <span>{formatZar(maxLimitZar)}</span>
      </div>
      <p className="mt-1.5 text-footnote text-ink-muted">
        {desiredLimitZar !== undefined
          ? `Covers your ${formatZar(desiredLimitZar)} limit.`
          : "The limit offered depends on an assessment."}
      </p>
    </div>
  );
}

/** Credit payoff and home loan: the total cost the hero figure leaves out, with repayable share bar. */
export function CostSpotlight({
  label,
  amountZar,
  totalRepayableZar,
  hint,
}: {
  label: string;
  amountZar?: number;
  totalRepayableZar?: number;
  hint?: string;
}) {
  const settled = useBarsSettled();
  const reduce = useAppReducedMotion();
  if (amountZar === undefined) return null;

  const hasShare =
    totalRepayableZar !== undefined && totalRepayableZar > amountZar && amountZar > 0;
  const costPct = hasShare ? Math.round((amountZar / totalRepayableZar) * 100) : undefined;

  return (
    <div className="mt-4 border-t border-line/50 pt-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="flex items-center gap-1.5">
          <Coins aria-hidden className="size-4 shrink-0 text-catch" />
          <span className="text-footnote font-semibold text-ink-muted">{label}</span>
        </span>
        <Figure value={formatZar(amountZar)} size="figure" tone="catch" className="shrink-0" />
      </div>
      {hasShare && costPct !== undefined && (
        <div className="mt-2.5">
          <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-inset">
            <motion.span
              className="block h-full w-full origin-left rounded-full bg-catch"
              initial={false}
              animate={{ scaleX: settled ? Math.min(costPct / 100, 1) : 0 }}
              transition={reduce ? { duration: 0 } : SPRING_TACTILE}
            />
          </div>
          <p className="mt-1.5 flex flex-wrap justify-between gap-x-3 text-caption tabular-nums text-ink-muted">
            <span>{costPct}% of total repayable goes to credit costs</span>
            <span>Total {formatZar(totalRepayableZar)}</span>
          </p>
        </div>
      )}
      {hint && <p className="mt-1.5 text-footnote text-ink-muted">{hint}</p>}
    </div>
  );
}

/**
 * The quantified impact the row carries: one figure, copied from the tool
 * row, with its plain-language label. It leads the widget stack so the size
 * of the catch is read before any breakdown.
 */
export function ImpactSpotlight({
  label,
  amountZar,
  hint,
}: {
  label: string;
  amountZar?: number;
  hint?: string;
}) {
  if (amountZar === undefined) return null;
  return (
    <div className="border-b border-line/50 pb-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <WidgetLabel>{label}</WidgetLabel>
        <Figure value={formatZar(amountZar)} size="row" className="shrink-0" />
      </div>
      {hint && <p className="mt-1.5 text-footnote text-ink-muted">{hint}</p>}
    </div>
  );
}
