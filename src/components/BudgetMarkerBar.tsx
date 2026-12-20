"use client";
import { budgetMarker } from "@/lib/budget-marker";
import { formatZar } from "@/lib/engine/money";
import { keepMoneyTogether } from "@/lib/keep-money";
/**
 * The priced monthly figure against the person's stated budget: a filled
 * bar for the spend and a marker for the budget line, with both amounts and
 * the gap printed in words. Pure view of two numbers the caller already
 * holds (a verified card figure and a stated budget); with no stated budget
 * it renders nothing, so it can never invent a limit to measure against.
 */
export function BudgetMarkerBar({
  monthlyZar,
  budgetZar,
  showDelta = true,
}: {
  monthlyZar: number;
  budgetZar?: number;
  /** The gap sentence under the bar; off where the surface already states it. */
  showDelta?: boolean;
}) {
  const marker = budgetMarker(monthlyZar, budgetZar);
  if (!marker) return null;
  const deltaText =
    marker.deltaZar === 0
      ? `Exactly at your ${formatZar(marker.budgetZar)} monthly budget`
      : `${formatZar(Math.abs(marker.deltaZar))} ${marker.withinBudget ? "under" : "over"} your ${formatZar(marker.budgetZar)} monthly budget`;
  return (
    <div data-budget-marker="" className="mt-3">
      <div className="relative" role="img" aria-label={keepMoneyTogether(deltaText)}>
        <div
          aria-hidden
          className="h-2 overflow-hidden rounded-full border border-line/55 bg-inset"
        >
          <span
            className={`block h-full rounded-full ${marker.withinBudget ? "bg-verify" : "bg-catch"}`}
            style={{ width: `${marker.fillPct}%` }}
          />
        </div>
        <span
          aria-hidden
          className="absolute -inset-y-0.5 w-0.5 -translate-x-1/2 rounded-full bg-ink"
          style={{ left: `${marker.markerPct}%` }}
        />
      </div>
      <p className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3 text-footnote">
        {showDelta ? (
          <span className={marker.withinBudget ? "text-ink-muted" : "font-semibold text-catch"}>
            {keepMoneyTogether(deltaText)}
          </span>
        ) : (
          <span className="text-ink-muted">Your budget</span>
        )}
        <span className="tabular-nums text-ink-subtle">{formatZar(marker.budgetZar)}</span>
      </p>
    </div>
  );
}
