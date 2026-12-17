import { formatZar } from "@/lib/engine/money";
import { rateCardFor } from "./rate-history";
import { formatRateDate } from "./rate-facts";
import { providerQuestions } from "./provider-questions";
import type { DeskCategory } from "@/lib/categories";

export interface SharePlanInput {
  provider: string;
  name: string;
  monthlyZar: number;
  annualTotalZar?: number;
  finePrintCatch?: string;
  productId: string;
  category?: DeskCategory;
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
  if (plan.annualTotalZar !== undefined) {
    lines.push(`Estimated year total: ${formatZar(plan.annualTotalZar)}`);
  }
  if (source) {
    lines.push(
      `${source.published ? "Rate card" : "Indicative dataset"} · effective ${formatRateDate(source.meta.effectiveFrom)} · ${source.meta.rateCardVersion}`,
    );
  }
  const questions = providerQuestions({
    productId: plan.productId,
    category: plan.category,
    finePrintCatch: plan.finePrintCatch,
  });
  if (questions.length > 0) {
    lines.push("Ask the provider:");
    for (const question of questions.slice(0, 3)) lines.push(`- ${question.question}`);
  }
  lines.push("Indicative amounts only. Final terms sit with the provider.");
  return lines.join("\n");
}
