import { formatZar } from "@/lib/engine/money";
import { rateCardFor } from "./rate-history";
import { formatRateDate } from "./rate-facts";

export interface SharePlanInput {
  provider: string;
  name: string;
  monthlyZar: number;
  finePrintCatch?: string;
  productId: string;
}

/**
 * A short catch-first summary of one plan to copy and send to a partner.
 * Built only from the fields named here: private notes, household inputs,
 * decision ids and the rest of the conversation are never part of it.
 */
export function planShareText(plan: SharePlanInput): string {
  const source = rateCardFor(plan.productId);
  const lines = [
    `QuoteDesk · ${plan.provider} ${plan.name}`,
    `The catch: ${plan.finePrintCatch || "Not stated in this comparison. Check with the provider."}`,
    `${formatZar(plan.monthlyZar)} a month · indicative`,
  ];
  if (source) {
    lines.push(
      `${source.published ? "Rate card" : "Indicative dataset"} · effective ${formatRateDate(source.meta.effectiveFrom)} · ${source.meta.rateCardVersion}`,
    );
  }
  lines.push("Indicative amounts only. Final terms sit with the provider.");
  return lines.join("\n");
}
