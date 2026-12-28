import { searchCredit } from "./credit";
import { searchHomeLoan } from "./home-loan";
import { INSURANCE_PLANS } from "@/lib/data/insurance-plans";
import { searchInsurance, claimExcessCents } from "./insurance";
import { outOfPocket } from "./medical";
import { toCents, toZar } from "./money";
import { MEDICAL_PLANS, SCENARIOS, type MedicalScenario } from "@/lib/data/medical-schemes";
import type { InlineAdjustmentContext, InlineOffer } from "@/lib/inline-result";

type Loan = Extract<InlineAdjustmentContext, { kind: "credit" | "home-loan" }>;
type Insurance = Extract<InlineAdjustmentContext, { kind: "insurance" }>;

export function repaymentScenarios(input: Loan, offers: InlineOffer[], months: number) {
  const search = input.kind === "credit" ? searchCredit : searchHomeLoan;
  const price = (termMonths: number) => search({ ...input, termMonths, limit: undefined }).options;
  const original = price(input.termMonths);
  const current = months === input.termMonths ? original : price(months);
  return offers.map((offer) => {
    const base = original.find((o) => o.offerId === offer.productId);
    const next = current.find((o) => o.offerId === offer.productId);
    if (!base || !next || toCents(base.monthlyTotalZar) !== toCents(offer.monthlyZar)) return null;
    return {
      base,
      next,
      monthlyChange: toZar(toCents(next.monthlyTotalZar) - toCents(base.monthlyTotalZar)),
      totalChange: toZar(toCents(next.totalRepayableZar) - toCents(base.totalRepayableZar)),
    };
  });
}

// Exposure if the stated excess is due in full each time. No benefit or payout is inferred.
export function claimScenarios(input: Insurance, offers: InlineOffer[], count: number) {
  const { quotes } = searchInsurance({ ...input, limit: undefined });
  return offers.map((offer) => {
    const quote = quotes.find((q) => q.planId === offer.productId);
    if (
      !quote ||
      toCents(quote.monthlyPremiumZar) !== toCents(offer.monthlyZar) ||
      !Number.isInteger(count) ||
      count < 0 ||
      count > 3
    )
      return null;
    const plan = INSURANCE_PLANS.find((p) => p.id === quote.planId);
    if (!plan) return null;
    const excess = claimExcessCents(plan, input.sumInsuredZar, count);
    if (excess === null) return null;
    return { quote, excess: toZar(excess), year: toZar(toCents(quote.annualPremiumZar) + excess) };
  });
}

export function careScenarios(offers: InlineOffer[], event: MedicalScenario) {
  return offers.map((offer) => {
    const plan = MEDICAL_PLANS.find((p) => p.id === offer.productId);
    return plan && Object.hasOwn(SCENARIOS, event) ? outOfPocket(plan, event) : null;
  });
}
