"use client";

import { CheckCircle } from "@phosphor-icons/react/dist/csr/CheckCircle";
import { WarningCircle } from "@phosphor-icons/react/dist/csr/WarningCircle";
import { motion } from "motion/react";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { useBarsSettled } from "@/components/streaming-context";
import { budgetMarker } from "@/lib/budget-marker";
import { formatZar } from "@/lib/engine/money";
import { keepMoneyTogether } from "@/lib/keep-money";
import { SPRING_TACTILE } from "@/lib/motion";

/**
 * The priced monthly figure against the person's stated budget: a compositor
 * animated bar for the spend and a marker for the budget line, with both
 * amounts, an explicit icon+text verdict, and the exact gap printed in words.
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
  const settled = useBarsSettled();
  const reduce = useAppReducedMotion();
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
          className="h-2.5 overflow-hidden rounded-full bg-inset ring-1 ring-inset ring-line/55"
        >
          <motion.span
            className={`block h-full w-full origin-left rounded-full ${
              marker.withinBudget ? "bg-verify" : "bg-catch"
            }`}
            initial={false}
            animate={{ scaleX: settled ? Math.min(Math.max(marker.fillPct, 0), 100) / 100 : 0 }}
            transition={reduce ? { duration: 0 } : SPRING_TACTILE}
          />
        </div>
        <span
          aria-hidden
          className="absolute -inset-y-1 w-0.5 -translate-x-1/2 rounded-full bg-ink"
          style={{ left: `${marker.markerPct}%` }}
        />
      </div>
      <p className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-footnote">
        {showDelta ? (
          <span
            className={`inline-flex items-center gap-1.5 ${
              marker.withinBudget ? "text-ink-muted" : "font-semibold text-catch"
            }`}
          >
            {marker.withinBudget ? (
              <CheckCircle aria-hidden weight="fill" className="size-3.5 shrink-0 text-verify" />
            ) : (
              <WarningCircle aria-hidden weight="fill" className="size-3.5 shrink-0 text-catch" />
            )}
            <span>{keepMoneyTogether(deltaText)}</span>
          </span>
        ) : (
          <span className="text-ink-muted">Your budget</span>
        )}
        <span className="tabular-nums text-ink-subtle">{formatZar(marker.budgetZar)}</span>
      </p>
    </div>
  );
}
