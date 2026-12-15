import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import { householdPremiumCents } from "@/lib/engine/medical";
import { toZar } from "@/lib/engine/money";
import type { InlineOffer } from "@/lib/inline-result";

export interface HouseholdShape {
  adults: number;
  children: number;
  childAges?: number[];
  ageYears?: number;
  creditableCoverYears?: number;
}

export interface HouseholdPreviewRow {
  productId: string;
  label: string;
  oldZar: number;
  newZar: number;
}

function sameShape(a: HouseholdShape, b: HouseholdShape): boolean {
  return (
    a.adults === b.adults &&
    a.children === b.children &&
    JSON.stringify(a.childAges ?? null) === JSON.stringify(b.childAges ?? null) &&
    a.ageYears === b.ageYears &&
    a.creditableCoverYears === b.creditableCoverYears
  );
}

/**
 * The figures that change when a household shape changes, priced on the same
 * rate-table rows the comparison already used. Only medical premiums move with
 * adults, children or child ages; other categories return no rows. Rows whose
 * premium stays the same are left out, so the reader sees only changes, with
 * the old amount beside the new one.
 */
export function householdPreview(
  offers: readonly InlineOffer[],
  before: HouseholdShape,
  after: HouseholdShape,
): HouseholdPreviewRow[] {
  if (sameShape(before, after)) return [];
  const rows: HouseholdPreviewRow[] = [];
  for (const offer of offers) {
    if (offer.category !== "medical") continue;
    const plan = MEDICAL_PLANS.find((candidate) => candidate.id === offer.productId);
    if (!plan) continue;
    const oldZar = toZar(householdPremiumCents(plan, before));
    const newZar = toZar(householdPremiumCents(plan, after));
    if (oldZar === newZar) continue;
    rows.push({
      productId: offer.productId,
      label: `${offer.provider} · ${offer.name}`,
      oldZar,
      newZar,
    });
  }
  return rows;
}
