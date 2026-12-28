import "@/lib/zod-jitless";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import { INSURANCE_PLANS } from "@/lib/data/insurance-plans";
import { CREDIT_OFFERS } from "@/lib/data/credit-offers";
import { CREDIT_CARD_OFFERS } from "@/lib/data/credit-cards";
import { currentHomeLoans } from "@/lib/data/home-loans";
import { isPublishedRateCard, type RateCardMeta } from "./data/rate-card";
import { isToolUIPart, type UIMessage } from "ai";
/** The provenance behind one product, whichever table priced it. */
export interface RateCardSource {
  publisher: string;
  meta: RateCardMeta;
  /** True when a publisher document stands behind the row (medical today). */
  published: boolean;
}

/** The rate row behind a product in any category, or null when unknown. */
export function rateCardFor(productId: string): RateCardSource | null {
  const medical = MEDICAL_PLANS.find((plan) => plan.id === productId);
  if (medical) return { publisher: medical.scheme, meta: medical, published: true };
  const insurance = INSURANCE_PLANS.find((plan) => plan.id === productId);
  if (insurance) {
    return {
      publisher: insurance.provider,
      meta: insurance,
      published: isPublishedRateCard(insurance),
    };
  }
  const credit = CREDIT_OFFERS.find((offer) => offer.id === productId);
  if (credit) {
    return { publisher: credit.lender, meta: credit, published: isPublishedRateCard(credit) };
  }
  const card = CREDIT_CARD_OFFERS.find((offer) => offer.id === productId);
  if (card) {
    return { publisher: card.issuer, meta: card, published: isPublishedRateCard(card) };
  }
  const homeLoan = currentHomeLoans().find((offer) => offer.id === productId);
  if (homeLoan) {
    return { publisher: homeLoan.lender, meta: homeLoan, published: isPublishedRateCard(homeLoan) };
  }
  return null;
}

export function changedSources(parts: UIMessage["parts"]) {
  const changed = new Set<string>();
  function visit(value: unknown, depth: number) {
    if (!value || typeof value !== "object" || depth > 5) return;
    if (Array.isArray(value)) {
      for (const item of value) visit(item, depth + 1);
      return;
    }
    const record = value as Record<string, unknown>;
    const id = record.planId ?? record.offerId ?? record.productId;
    if (
      typeof id === "string" &&
      typeof record.rateCardVersion === "string" &&
      typeof record.effectiveFrom === "string"
    ) {
      const current = rateCardFor(id);
      if (
        !current ||
        current.meta.rateCardVersion !== record.rateCardVersion ||
        current.meta.effectiveFrom !== record.effectiveFrom
      )
        changed.add(current?.publisher ?? "Unavailable product");
    }
    for (const key of [
      "options",
      "quotes",
      "offers",
      "plans",
      "results",
      "medical",
      "insurance",
      "credit",
    ])
      visit(record[key], depth + 1);
  }
  for (const part of parts)
    if (isToolUIPart(part) && part.state === "output-available") visit(part.output, 0);
  return Array.from(changed);
}
