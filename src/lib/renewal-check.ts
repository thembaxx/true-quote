/**
 * The January renewal check: what the published 2027 tables say a household
 * will pay a month, set against the figure the person says they pay today.
 *
 * Every figure is read from a published MEDICAL_PLANS row and the household
 * maths in engine/medical, in integer cents. Nothing is estimated, averaged or
 * entered by the model. When the person's plan is not in the tables, the desk
 * says so and shows only the rows it can price. A row whose published year has
 * passed is refused, never shown as current.
 *
 * The renewal cut-off date is not in these tables, so none is stated: the
 * result names the gap and asks the scheme to confirm it. That is the same
 * rule every other figure on the desk follows, and it is deliberate here:
 * a wrong deadline would cost someone a year of cover.
 */
import { MEDICAL_PLANS, rateCardIsCurrent, type MedicalPlan } from "@/lib/data/medical-schemes";
import { householdPremiumCents } from "@/lib/engine/medical";
import { formatZar, toCents, toZar } from "@/lib/engine/money";
import { providerQuestions } from "@/lib/provider-questions";

/** Same household bounds as the medical tool schemas (src/lib/inputs.ts). */
export const RENEWAL_MAX_ADULTS = 6;
export const RENEWAL_MIN_ADULTS = 1;
export const RENEWAL_MAX_CHILDREN = 10;
/** A monthly household contribution above this is treated as a typo, not a price. */
export const RENEWAL_MAX_MONTHLY_ZAR = 1_000_000;

export interface RenewalInput {
  /** A MEDICAL_PLANS id, or null when the plan is not in the tables. */
  planId: string | null;
  /** What the household pays a month now, in rand, as the renewal letter states it. */
  currentMonthlyZar: number;
  /** Total adults on the policy, including the main member. */
  adults: number;
  /** Child dependants, priced at the child rate (no ages are collected here). */
  children: number;
}

export interface RenewalAlternative {
  planId: string;
  scheme: string;
  plan: string;
  tier: MedicalPlan["tier"];
  /** 2027 monthly contribution for the same household, in rand. */
  monthlyZar: number;
  /** Signed change in cents against the figure the household pays today. */
  monthlyChangeCents: number;
  finePrintCatch: string;
  effectiveFrom: string;
  rateCardVersion: string;
  sourceUrl: string;
}

export type RenewalOutcome =
  | { status: "invalid"; message: string }
  | { status: "stale"; message: string }
  | {
      status: "priced";
      plan: MedicalPlan;
      adults: number;
      children: number;
      currentMonthlyZar: number;
      nextMonthlyZar: number;
      /** Twelve times the next monthly contribution, in rand. */
      nextAnnualZar: number;
      /** Signed change in rand against what the household pays today. */
      changeMonthlyZar: number;
      /** Signed change in rand over twelve months. */
      changeAnnualZar: number;
      /** Share change against today's premium, one decimal place. */
      changePct: number;
      alternatives: RenewalAlternative[];
      questions: string[];
    }
  | {
      status: "not-in-tables";
      adults: number;
      children: number;
      currentMonthlyZar: number;
      alternatives: RenewalAlternative[];
      questions: string[];
    };

/** "2 adults and 1 child", "1 adult", "2 adults and 2 children". */
export function renewalHouseholdLabel(adults: number, children: number): string {
  const adultPart = adults === 1 ? "1 adult" : `${adults} adults`;
  if (children === 0) return adultPart;
  const childPart = children === 1 ? "1 child" : `${children} children`;
  return `${adultPart} and ${childPart}`;
}

function alternativeFor(
  plan: MedicalPlan,
  household: { adults: number; children: number },
  currentCents: number,
): RenewalAlternative {
  const cents = householdPremiumCents(plan, household);
  return {
    planId: plan.id,
    scheme: plan.scheme,
    plan: plan.plan,
    tier: plan.tier,
    monthlyZar: toZar(cents),
    monthlyChangeCents: cents - currentCents,
    finePrintCatch: plan.finePrintCatch,
    effectiveFrom: plan.effectiveFrom,
    rateCardVersion: plan.rateCardVersion,
    sourceUrl: plan.sourceUrl,
  };
}

function byMonthlyThenId(a: RenewalAlternative, b: RenewalAlternative): number {
  return a.monthlyZar - b.monthlyZar || a.planId.localeCompare(b.planId);
}

/** Questions that hold for any scheme when the person's plan is not in these tables. */
const GENERIC_QUESTIONS = [
  "Which hospitals, day clinics and specialists are on my plan's network, and does a referral or pre-authorisation apply?",
  "Which waiting periods or pre-existing condition exclusions apply to us, and when do they end?",
  "What will my 2027 premium be in writing, and what exactly changed from 2026?",
  "What is the switch cut-off date, and what would moving cost us?",
];

function questionsFor(plan: MedicalPlan): string[] {
  return providerQuestions({
    productId: plan.id,
    category: "medical",
    finePrintCatch: plan.finePrintCatch,
  })
    .map((entry) => entry.question)
    .slice(0, 4);
}

export function renewalCheck(input: RenewalInput, now: Date = new Date()): RenewalOutcome {
  const { adults, children, currentMonthlyZar, planId } = input;
  if (!Number.isInteger(adults) || adults < RENEWAL_MIN_ADULTS || adults > RENEWAL_MAX_ADULTS) {
    return {
      status: "invalid",
      message: `Enter between ${RENEWAL_MIN_ADULTS} and ${RENEWAL_MAX_ADULTS} adults on the policy, including you.`,
    };
  }
  if (!Number.isInteger(children) || children < 0 || children > RENEWAL_MAX_CHILDREN) {
    return {
      status: "invalid",
      message: `Enter between 0 and ${RENEWAL_MAX_CHILDREN} child dependants.`,
    };
  }
  if (
    !Number.isFinite(currentMonthlyZar) ||
    currentMonthlyZar <= 0 ||
    currentMonthlyZar > RENEWAL_MAX_MONTHLY_ZAR
  ) {
    return {
      status: "invalid",
      message:
        "Enter the monthly amount you pay now in rand, from your renewal letter or statement.",
    };
  }

  const currentCents = toCents(currentMonthlyZar);
  const household = { adults, children };
  const currentPlans = MEDICAL_PLANS.filter((plan) => rateCardIsCurrent(plan, now));
  const alternatives = currentPlans
    .filter((plan) => plan.id !== planId)
    .map((plan) => alternativeFor(plan, household, currentCents))
    .sort(byMonthlyThenId);

  if (!planId) {
    return {
      status: "not-in-tables",
      adults,
      children,
      currentMonthlyZar: toZar(currentCents),
      alternatives,
      questions: GENERIC_QUESTIONS,
    };
  }

  const plan = MEDICAL_PLANS.find((row) => row.id === planId);
  if (!plan) {
    return {
      status: "invalid",
      message:
        "That plan is not one of the rows in these tables. Choose it from the list, or say it is not in the tables.",
    };
  }
  if (!rateCardIsCurrent(plan, now)) {
    return {
      status: "stale",
      message:
        "This plan's published rate table is past its year and is paused until it is checked. The desk will not show a stale contribution as your 2027 figure.",
    };
  }

  const nextCents = householdPremiumCents(plan, household);
  const changeCents = nextCents - currentCents;
  return {
    status: "priced",
    plan,
    adults,
    children,
    currentMonthlyZar: toZar(currentCents),
    nextMonthlyZar: toZar(nextCents),
    nextAnnualZar: toZar(nextCents * 12),
    changeMonthlyZar: toZar(changeCents),
    changeAnnualZar: toZar(changeCents * 12),
    changePct: Math.round((changeCents / currentCents) * 1000) / 10,
    alternatives,
    questions: questionsFor(plan),
  };
}

function signedChange(cents: number): string {
  if (cents === 0) return "unchanged";
  const direction = cents > 0 ? "up" : "down";
  return `${direction} ${formatZar(toZar(Math.abs(cents)))}`;
}

/**
 * A short, deterministic switch pack for one renewal check. Catch first, no
 * account, no phone number and no decision id: only the fields named here.
 * Returns "" when the check has no figures to share.
 */
export function renewalShareText(outcome: RenewalOutcome): string {
  if (outcome.status === "priced") {
    const { plan } = outcome;
    const household = renewalHouseholdLabel(outcome.adults, outcome.children);
    const lines = [
      `QuoteDesk renewal check: ${plan.scheme} ${plan.plan}`,
      `The catch: ${plan.finePrintCatch}`,
      `2027 monthly for ${household}: ${formatZar(outcome.nextMonthlyZar)} (published 2027 table)`,
      `You said you pay ${formatZar(outcome.currentMonthlyZar)} a month now: ${signedChange(toCents(outcome.changeMonthlyZar))} a month, ${signedChange(toCents(outcome.changeAnnualZar))} a year.`,
    ];
    if (outcome.alternatives.length > 0) {
      lines.push("Other plans in these published tables, 2027 monthly:");
      for (const alt of outcome.alternatives) {
        lines.push(
          `- ${alt.scheme} ${alt.plan}: ${formatZar(alt.monthlyZar)} a month (${signedChange(alt.monthlyChangeCents)} vs what you pay now)`,
        );
        lines.push(`  The catch: ${alt.finePrintCatch}`);
      }
    }
    lines.push(
      "2027 tables start 1 January 2027. The desk holds no sourced switch cut-off date: confirm it with the scheme.",
    );
    if (outcome.questions.length > 0) {
      lines.push("Ask the provider:");
      for (const question of outcome.questions) lines.push(`- ${question}`);
    }
    lines.push(
      `Source: ${plan.rateCardVersion}, effective ${plan.effectiveFrom}, ${plan.sourceUrl}`,
      "Published table figures for the plan's 2027 year, not a quote. Final terms sit with the scheme.",
    );
    return lines.join("\n");
  }
  if (outcome.status === "not-in-tables") {
    const household = renewalHouseholdLabel(outcome.adults, outcome.children);
    const lines = [
      "QuoteDesk renewal check",
      "Your plan is not in these published 2027 tables, so the desk cannot state its 2027 increase.",
      `You pay ${formatZar(outcome.currentMonthlyZar)} a month now for ${household}.`,
      "What it can show: the published 2027 tables for the same household.",
    ];
    for (const alt of outcome.alternatives) {
      lines.push(
        `- ${alt.scheme} ${alt.plan}: ${formatZar(alt.monthlyZar)} a month (${signedChange(alt.monthlyChangeCents)} vs what you pay now)`,
      );
      lines.push(`  The catch: ${alt.finePrintCatch}`);
    }
    lines.push("Published table figures, not a quote. Final terms sit with the scheme.");
    return lines.join("\n");
  }
  return "";
}

/** A wa.me share link carrying the switch pack and a landing link to /renewal. */
export function buildRenewalWhatsAppUrl(text: string, origin: string): string {
  const landing = `${origin.replace(/\/+$/, "")}/renewal`;
  return `https://wa.me/?text=${encodeURIComponent(`${text}\n\nCheck yours: ${landing}`)}`;
}
