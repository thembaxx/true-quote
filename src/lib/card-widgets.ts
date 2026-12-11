/**
 * Which widgets a priced row earns, decided by the data it carries.
 *
 * The builder still chooses the card type per tool (its hero figure and
 * basis differ by category), but the widget stack under that hero is
 * resolved here from field presence: a row with cover shares gets cover
 * bars, a row with a limit range gets the range bar, and so on. A future
 * credit or insurance row that reuses this field vocabulary gets its
 * widget with no card change, provided the builder copies the fields and
 * the catalog accepts them. Rendering nothing for absent fields is the
 * contract: a widget never invents the figure it would have shown.
 */

export type CardWidgetKind =
  | "impact"
  | "limit-range"
  | "cover-bars"
  | "excess"
  | "instalment-breakdown"
  | "cost-to-settle"
  | "total-cost";

export interface CardWidgetData {
  productId?: string;
  excessZar?: number;
  gpCoverPct?: number;
  specialistCoverPct?: number;
  dayClinicCoverPct?: number;
  admissionCoverPct?: number;
  chronicMedsCoverPct?: number;
  monthlyInstalmentZar?: number;
  monthlyServiceFeeZar?: number;
  monthlyCreditLifeZar?: number;
  totalCostZar?: number;
  monthsToSettle?: number;
  minLimitZar?: number;
  maxLimitZar?: number;
  /** Quantified impact copied from the tool row, when the row carries one. */
  impactZar?: number;
}

export function cardWidgetKinds(card: CardWidgetData): CardWidgetKind[] {
  const kinds: CardWidgetKind[] = [];

  // The quantified impact leads the widget stack: it is the one figure the
  // catch and hero leave unstated, so it is read before any breakdown.
  if (card.impactZar !== undefined && card.impactZar > 0) {
    kinds.push("impact");
  }

  if (
    card.minLimitZar !== undefined &&
    card.maxLimitZar !== undefined &&
    card.maxLimitZar > card.minLimitZar
  ) {
    kinds.push("limit-range");
  }

  if (
    card.gpCoverPct !== undefined ||
    card.specialistCoverPct !== undefined ||
    card.dayClinicCoverPct !== undefined ||
    card.admissionCoverPct !== undefined ||
    card.chronicMedsCoverPct !== undefined
  ) {
    kinds.push("cover-bars");
  }

  if (card.excessZar !== undefined) {
    kinds.push("excess");
  }

  const breakdownSegments = [
    card.monthlyInstalmentZar,
    card.monthlyServiceFeeZar,
    card.monthlyCreditLifeZar,
  ].filter((value) => value !== undefined && value > 0).length;
  if (breakdownSegments >= 2) {
    kinds.push("instalment-breakdown");
  }

  if (card.totalCostZar !== undefined) {
    if (card.monthsToSettle !== undefined) {
      kinds.push("cost-to-settle");
    } else if (card.productId?.endsWith("-home-loan")) {
      kinds.push("total-cost");
    }
  }

  return kinds;
}
