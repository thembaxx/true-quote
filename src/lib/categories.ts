/**
 * One name per comparison category, shared by every surface that labels a
 * quote. Before this, credit was "Personal loan" on some screens and
 * "Personal credit" on others, and each card re-typed the rate-table line.
 *
 * The category union is structural, so `QuoteCategory` and
 * `SavedQuoteCategory` both index these maps without importing a component.
 */
export type DeskCategory = "medical" | "insurance" | "credit";

export const CATEGORY_LABEL: Record<DeskCategory, string> = {
  medical: "Medical aid",
  insurance: "Insurance",
  credit: "Personal loan",
};

/** The rate table behind each category, phrased the same way wherever it is cited. */
export const CATEGORY_SOURCE: Record<DeskCategory, string> = {
  medical: "medical scheme rate table",
  insurance: "indicative insurance dataset",
  credit: "indicative personal loan dataset",
};

// The engine groups three distinct products under credit. Keep that
// contract for pricing and give each product its own display copy.
export function productLabel(category: DeskCategory, productId: string) {
  if (category === "credit") {
    if (productId.endsWith("-credit-card")) return "Credit card";
    if (productId.endsWith("-home-loan")) return "Home loan";
  }
  return CATEGORY_LABEL[category];
}

export function productSource(category: DeskCategory, productId: string) {
  return category === "credit"
    ? "indicative " + productLabel(category, productId).toLowerCase() + " dataset"
    : CATEGORY_SOURCE[category];
}
