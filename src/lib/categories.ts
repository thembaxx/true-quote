import { quoteProducts, type QuoteKind } from "./quote-products";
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
  insurance: "published insurance schedule",
  credit: "published lender terms and modelled repayments",
};

// The engine groups three distinct products under credit. Keep that
// contract for pricing and give each product its own display copy.
export function productLabel(category: DeskCategory, productId: string) {
  if (productId.startsWith("check.")) {
    const kind = productId.split(".")[1] as QuoteKind;
    if (Object.hasOwn(quoteProducts, kind)) return quoteProducts[kind].label;
  }
  if (category === "insurance") {
    const labels: Record<string, string> = {
      car: "Car insurance",
      home: "Building insurance",
      contents: "Contents insurance",
      life: "Life insurance",
      phone: "Phone insurance",
    };
    const suffix = productId.split("-").at(-1) ?? "";
    if (Object.hasOwn(labels, suffix)) return labels[suffix];
  }
  if (category === "credit") {
    if (productId.endsWith("-credit-card")) return "Credit card";
    if (productId.endsWith("-home-loan")) return "Home loan";
  }
  return CATEGORY_LABEL[category];
}

export function productSource(category: DeskCategory, productId: string) {
  if (productId.startsWith("check.insurance-quote."))
    return productId.split(".")[2]?.endsWith("-phone")
      ? "Published provider schedule"
      : "User-supplied insurer quote";
  if (
    category === "insurance" &&
    !productId.startsWith("check.") &&
    productId !== "ackermans-phone"
  )
    return "Historical insurance estimate, request a fresh quote";
  if (productId.startsWith("check.")) {
    const kind = productId.split(".")[1] as QuoteKind;
    if (Object.hasOwn(quoteProducts, kind))
      return quoteProducts[kind].source === "agreement"
        ? "User-supplied agreement"
        : "Published provider schedule";
  }
  if (category === "credit" && productId.endsWith("-home-loan"))
    return "published lender fees and SARB prime scenario";
  return CATEGORY_SOURCE[category];
}
