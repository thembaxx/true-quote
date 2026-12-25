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

export interface ShareHouseholdPart {
  category: DeskCategory;
  provider: string;
  name: string;
  monthlyZar: number;
  annualZar: number;
  finePrintCatch: string;
}

export interface ShareHouseholdInput {
  parts: ShareHouseholdPart[];
  unpriced?: Array<{ category: DeskCategory; reason: string }>;
  monthlyTotalZar: number;
  annualTotalZar: number;
}

const HOUSEHOLD_CATEGORY_LABEL: Record<DeskCategory, string> = {
  medical: "Medical aid",
  insurance: "Insurance",
  credit: "Loan",
};

/**
 * A catch-first household summary with monthly and 12-month totals for sharing
 * outside the desk. Built only from displayed rows: private notes, household
 * ages, income, contact details and quote ids are never included.
 */
export function householdShareText(household: ShareHouseholdInput): string {
  const partial = (household.unpriced?.length ?? 0) > 0;
  const lines = [
    partial
      ? "QuoteDesk · Partial household estimate (not a full budget)"
      : "QuoteDesk · Household estimate",
  ];
  for (const part of household.parts) {
    lines.push(
      "",
      `${HOUSEHOLD_CATEGORY_LABEL[part.category]}: ${part.provider} ${part.name}`,
      `The catch: ${part.finePrintCatch || "Not stated in this comparison. Check with the provider."}`,
      `${formatZar(part.monthlyZar)} a month · ${formatZar(part.annualZar)} over the next 12 months`,
    );
  }
  if (partial && household.unpriced) {
    lines.push("", "Not priced in this estimate:");
    for (const gap of household.unpriced) {
      lines.push(`- ${HOUSEHOLD_CATEGORY_LABEL[gap.category]}: ${gap.reason}`);
    }
  }
  lines.push(
    "",
    `${partial ? "Priced monthly subtotal" : "Monthly total"}: ${formatZar(household.monthlyTotalZar)}`,
    `${partial ? "Priced 12-month subtotal" : "Next 12 months"}: ${formatZar(household.annualTotalZar)}`,
    "The 12-month view includes expected medical care costs, assumes no insurance claims, and includes the loan initiation fee where applicable.",
    "Indicative amounts only. Final terms sit with the provider.",
  );
  return lines.join("\n");
}
