import { knownGaps } from "@/lib/data-gaps";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import { INSURANCE_PLANS } from "@/lib/data/insurance-plans";
import { CREDIT_OFFERS } from "@/lib/data/credit-offers";
import { CREDIT_CARD_OFFERS } from "@/lib/data/credit-cards";
import { HOME_LOAN_OFFERS } from "@/lib/data/home-loans";
import type { DeskCategory } from "@/lib/categories";
import { rateCardFor } from "@/lib/rate-history";

function knownProduct(productId: string): boolean {
  return Boolean(rateCardFor(productId));
}

/**
 * A deterministic "ask the provider" pack: the questions a person must still
 * put to the scheme, insurer or lender before relying on an indicative figure.
 *
 * Every question is derived from the gaps the rate tables already declare
 * (`knownGaps`) and the row's own visible catch. No figure, provider fact or
 * promise is added, so the list is safe to carry in a share text or PDF.
 */
export interface ProviderQuestion {
  topic: string;
  question: string;
}

const QUESTION_BY_GAP: Record<string, string> = {
  "Hospital network membership":
    "Which hospitals, day clinics and specialists are on this plan's network, and does a referral or pre-authorisation apply?",
  "Waiting periods":
    "Which waiting periods or pre-existing condition exclusions apply to our household, and when do they end?",
  "Day-to-day limits":
    "What are the day-to-day and savings limits, which benefits do they cover, and can unused amounts carry over?",
  "Individual underwriting":
    "What health questions or underwriting will you apply before cover starts, and can the plan be declined or loaded?",
  "Final premium":
    "What will our final premium be in writing after underwriting and any excess choice, and what could change it?",
  "Policy wording":
    "Which exclusions and claim conditions apply, and what is the exact process and time limit for a claim?",
  "Final rate":
    "What interest rate and instalment will you offer in writing after the affordability assessment, and what fees apply?",
  "Fees and terms":
    "Which fees and charges are in the agreement, how is the rate fixed or changed, and what does early settlement cost?",
};

export interface ProviderQuestionInput {
  productId: string;
  category?: DeskCategory;
  finePrintCatch?: string;
}

function inferCategory(productId: string): DeskCategory {
  if (MEDICAL_PLANS.some((plan) => plan.id === productId)) return "medical";
  if (
    INSURANCE_PLANS.some((plan) => plan.id === productId) ||
    CREDIT_OFFERS.some((offer) => offer.id === productId) ||
    CREDIT_CARD_OFFERS.some((offer) => offer.id === productId) ||
    HOME_LOAN_OFFERS.some((offer) => offer.id === productId)
  ) {
    return INSURANCE_PLANS.some((plan) => plan.id === productId) ? "insurance" : "credit";
  }
  return "credit";
}

/**
 * The catch goes first, as it does everywhere else on the desk: the most
 * specific thing the row already says must be confirmed in writing before the
 * generic gap questions.
 */
export function providerQuestions({
  productId,
  category,
  finePrintCatch,
}: ProviderQuestionInput): ProviderQuestion[] {
  const resolvedCategory = category ?? inferCategory(productId);
  const questions: ProviderQuestion[] = [];
  const seen = new Set<string>();
  const add = (topic: string, question: string) => {
    const clean = question.replace(/\s+/g, " ").trim();
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    questions.push({ topic, question: clean });
  };

  const catchText = (finePrintCatch ?? "").replace(/\s+/g, " ").trim();
  if (catchText) {
    const question = /[.?!]$/.test(catchText)
      ? `Can you confirm this term in writing before we choose: ${catchText}`
      : `Can you confirm this term in writing before we choose: ${catchText}.`;
    add("The catch", question);
  }

  // A product the rate history does not know has no declared gaps to turn
  // into questions; only its catch (when given) earns one.
  if (!knownProduct(productId)) return questions.slice(0, 6);
  for (const gap of knownGaps(productId, resolvedCategory)) {
    add(
      gap.label,
      QUESTION_BY_GAP[gap.label] ??
        `Before we choose, please confirm the following in writing: ${gap.detail}`,
    );
  }
  return questions.slice(0, 6);
}

export function providerQuestionsFor(
  productId: string,
  category: DeskCategory | undefined,
  finePrintCatch?: string,
): ProviderQuestion[] {
  return providerQuestions({ productId, category, finePrintCatch });
}
