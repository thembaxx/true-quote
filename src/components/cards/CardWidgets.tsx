"use client";

import { Coins, WarningCircle } from "@phosphor-icons/react";
import { motion, useReducedMotion } from "motion/react";
import { formatZar } from "@/lib/engine/money";
import { spring, staggerDelay } from "@/lib/motion";
import type { CoverShares } from "@/components/cards/CardExtras";
import { Figure } from "@/components/ui/Figure";

/**
 * The widgets an offer card heroes under its figure, resolved by
 * `cardWidgetKinds` from the fields its row carries. Widgets are pure views
 * of props the builder copied from a tool row: widths, shares and marker
 * positions are computed from those numbers, never invented, and a widget
 * with nothing to show renders nothing. Bars move by transform only, on the
 * shared gentle spring with 40ms staggers, and stay still for reduced
 * motion. Charges keep hairline separation from the figure above; no widget
 * buries its label or truncates a decision-critical name.
 */

function WidgetLabel({ children, className = "" }: { children: string; className?: string }) {
  return (
    <p className={`text-caption font-semibold leading-none text-ink-muted ${className}`}>
      {children}
    </p>
  );
}

/** Medical aid: what the scheme pays for each kind of care, as shares. */
export function CoverBars({
  cover,
  entranceDelay = 0,
}: {
  cover: CoverShares;
  entranceDelay?: number;
}) {
  const reduce = useReducedMotion();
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

  return (
    <div className="mt-3.5 border-t border-line/80 pt-3">
      <WidgetLabel>Scheme pays</WidgetLabel>
      <ul className="mt-2.5 grid gap-2.5">
        {rows.map((row, index) => (
          <li
            key={row.label}
            className="grid grid-cols-[7.5rem_minmax(0,1fr)_2.75rem] items-center gap-x-2.5"
          >
            <span className="min-w-0 whitespace-normal break-words hyphens-auto text-footnote text-ink-muted">
              {row.label}
            </span>
            <span
              aria-hidden
              className="h-1.5 min-w-12 overflow-hidden rounded-full border border-line/50 bg-inset"
            >
              <motion.span
                className={`block h-full rounded-full ${row.pct >= 100 ? "bg-verify" : "bg-accent-fill"}`}
                style={{
                  width: `${Math.min(Math.max(row.pct, 0), 100)}%`,
                  transformOrigin: "left",
                }}
                initial={reduce ? false : { scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ ...spring.gentle, delay: entranceDelay + staggerDelay(index) }}
              />
            </span>
            <span className="text-right figure text-footnote font-semibold tabular-nums text-ink">
              {row.pct}%
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3 border-t border-line/70 pt-2 text-footnote">
        <span className="text-ink-muted">Lowest cover</span>
        <span className="font-medium tabular-nums text-ink">
          {lowest.label} {lowest.pct}%
        </span>
      </p>
    </div>
  );
}

/** Insurance: the amount the policyholder still pays when claiming. */
export function ExcessSpotlight({ excessZar }: { excessZar?: number }) {
  if (excessZar === undefined) return null;
  return (
    <div className="mt-3.5 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 border-t border-line/80 pt-3">
      <span
        aria-hidden
        className="flex size-9 shrink-0 items-center justify-center rounded-row border border-catch/20 bg-catch-soft/75 dark:border-catch/22 dark:bg-catch-soft/55"
      >
        <WarningCircle weight="fill" className="size-4 text-catch" />
      </span>
      <div className="min-w-0">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3">
          <WidgetLabel className="whitespace-nowrap">Excess per claim</WidgetLabel>
          <Figure value={formatZar(excessZar)} size="figure" className="shrink-0" />
        </div>
        <p className="mt-1 text-footnote text-ink-muted">You pay this when you claim</p>
      </div>
    </div>
  );
}

/** Personal loan: what the monthly total is made of, segment by segment. */
export function InstalmentBreakdown({
  instalmentZar,
  serviceFeeZar,
  creditLifeZar,
  entranceDelay = 0,
}: {
  instalmentZar?: number;
  serviceFeeZar?: number;
  creditLifeZar?: number;
  entranceDelay?: number;
}) {
  const reduce = useReducedMotion();
  const segments: { label: string; value: number; barClass: string }[] = [];
  if (instalmentZar !== undefined && instalmentZar > 0)
    segments.push({ label: "Instalment", value: instalmentZar, barClass: "bg-accent-fill" });
  if (serviceFeeZar !== undefined && serviceFeeZar > 0)
    segments.push({ label: "Service fee", value: serviceFeeZar, barClass: "bg-ink-subtle" });
  if (creditLifeZar !== undefined && creditLifeZar > 0)
    segments.push({ label: "Credit life", value: creditLifeZar, barClass: "bg-line-strong" });
  if (segments.length < 2) return null;
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  if (total <= 0) return null;

  return (
    <div className="mt-3.5 border-t border-line/80 pt-3">
      <WidgetLabel>What the monthly total includes</WidgetLabel>
      <div aria-hidden className="mt-2.5 flex h-2 gap-0.5">
        {segments.map((segment, index) => (
          <motion.span
            key={segment.label}
            className={`h-full rounded-full ${segment.barClass}`}
            style={{
              width: `${(segment.value / total) * 100}%`,
              transformOrigin: "left",
            }}
            initial={reduce ? false : { scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ ...spring.gentle, delay: entranceDelay + staggerDelay(index) }}
          />
        ))}
      </div>
      <ul className="mt-2.5 grid gap-1.5">
        {segments.map((segment) => (
          <li
            key={segment.label}
            className="grid grid-cols-[auto_minmax(0,1fr)_2.75rem_auto] items-baseline gap-x-2 text-footnote"
          >
            <span
              aria-hidden
              className={`size-2 shrink-0 translate-y-[-1px] rounded-full ${segment.barClass}`}
            />
            <span className="min-w-0 text-ink-muted">{segment.label}</span>
            <span className="figure text-right tabular-nums text-ink-subtle">
              {Math.round((segment.value / total) * 100)}%
            </span>
            <span className="figure text-right text-ink">{formatZar(segment.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Credit card opening: the wanted limit marked inside the card's range.
 * Ranges span orders of magnitude, so the marker sits on a log scale
 * between the labelled endpoints: a linear scale would crush every wanted
 * limit against the left edge and show nothing.
 */
export function LimitRangeBar({
  minLimitZar,
  maxLimitZar,
  desiredLimitZar,
  entranceDelay = 0,
}: {
  minLimitZar?: number;
  maxLimitZar?: number;
  desiredLimitZar?: number;
  entranceDelay?: number;
}) {
  const reduce = useReducedMotion();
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
  const showMarkerLabel = markerPct !== null && markerPct >= 10 && markerPct <= 90;

  return (
    <div className="mt-3.5 border-t border-line/80 pt-3">
      <WidgetLabel>Limit range</WidgetLabel>
      <div className="relative mt-8 h-2 rounded-full border border-line/55 bg-inset">
        {markerPct !== null && (
          <>
            <motion.span
              aria-hidden
              className="absolute inset-y-0 left-0 rounded-full bg-accent-fill"
              style={{ width: `${markerPct}%`, transformOrigin: "left" }}
              initial={reduce ? false : { scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ ...spring.gentle, delay: entranceDelay }}
            />
            {showMarkerLabel && (
              <span
                aria-hidden
                className="absolute -top-7 -translate-x-1/2 whitespace-nowrap rounded-full border border-accent/25 bg-accent-soft px-2 py-0.5 text-caption font-semibold tabular-nums text-accent"
                style={{ left: `${markerPct}%` }}
              >
                {formatZar(desiredLimitZar as number)}
              </span>
            )}
            <span
              aria-hidden
              className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-accent-fill bg-shell shadow-rest"
              style={{ left: `${markerPct}%` }}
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

/** Credit payoff and home loan: the total cost the hero figure leaves out. */
export function CostSpotlight({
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
    <div className="mt-3.5 border-t border-line/80 pt-3">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3">
        <span className="flex items-center gap-1.5">
          <Coins aria-hidden className="size-4 shrink-0 text-warn" />
          <span className="whitespace-nowrap text-caption font-semibold leading-none text-ink-muted">
            {label}
          </span>
        </span>
        <Figure value={formatZar(amountZar)} size="figure" tone="warn" className="shrink-0" />
      </div>
      {hint && <p className="mt-1.5 text-footnote text-ink-muted">{hint}</p>}
    </div>
  );
}

/**
 * The quantified impact the row carries (Origin's "free up $360 a month"):
 * one figure, copied from the tool row, with its plain-language label. It
 * leads the widget stack so the size of the catch is read before any
 * breakdown; with no amount it renders nothing and invents nothing.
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
    <div className="mt-3.5 border-t border-line/80 pt-3">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3">
        <WidgetLabel>{label}</WidgetLabel>
        <Figure value={formatZar(amountZar)} size="figure" className="shrink-0" />
      </div>
      {hint && <p className="mt-1.5 text-footnote text-ink-muted">{hint}</p>}
    </div>
  );
}
