/**
 * Spend against a stated monthly budget, as pure positions for a marker bar.
 *
 * The budget is the person's own figure (a tool input), never a benchmark:
 * with no stated budget, or nothing priced to measure, this returns null and
 * the bar renders nothing. The scale is the larger of spend and budget, so
 * an over-budget spend still shows how far past the marker it runs instead
 * of clamping silently at the edge.
 */
export interface BudgetMarker {
  monthlyZar: number;
  budgetZar: number;
  /** Signed distance to the budget in rand: positive is under, negative over. */
  deltaZar: number;
  withinBudget: boolean;
  /** Spend share of the scale, 0 to 100. */
  fillPct: number;
  /** Budget marker position on the same scale, 0 to 100. */
  markerPct: number;
}

export function budgetMarker(
  monthlyZar: number | undefined,
  budgetZar: number | undefined,
): BudgetMarker | null {
  if (monthlyZar === undefined || budgetZar === undefined) return null;
  if (!Number.isFinite(monthlyZar) || !Number.isFinite(budgetZar)) return null;
  if (monthlyZar < 0 || budgetZar <= 0) return null;
  const scale = Math.max(monthlyZar, budgetZar);
  if (scale <= 0) return null;
  return {
    monthlyZar,
    budgetZar,
    deltaZar: budgetZar - monthlyZar,
    withinBudget: monthlyZar <= budgetZar,
    fillPct: Math.min(Math.max((monthlyZar / scale) * 100, 0), 100),
    markerPct: Math.min(Math.max((budgetZar / scale) * 100, 0), 100),
  };
}
