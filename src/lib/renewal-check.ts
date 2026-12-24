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
import {
  householdPremiumCents,
  lateJoinerPenaltyCents,
  type MedicalHousehold,
} from "@/lib/engine/medical";
import { formatZar, toCents, toZar } from "@/lib/engine/money";
import { providerQuestions } from "@/lib/provider-questions";

/** Same household bounds as the medical tool schemas (src/lib/inputs.ts). */
export const RENEWAL_MAX_ADULTS = 6;
export const RENEWAL_MIN_ADULTS = 1;
export const RENEWAL_MAX_CHILDREN = 10;
export const RENEWAL_MAX_CHILD_AGE = 30;
export const RENEWAL_MIN_AGE = 18;
export const RENEWAL_MAX_AGE = 100;
export const RENEWAL_MAX_COVER_YEARS = 60;
/** A monthly household contribution above this is treated as a typo, not a price. */
export const RENEWAL_MAX_MONTHLY_ZAR = 1_000_000;

/** Coarse, privacy-safe channel tokens allowed in a renewal landing link. */
export const RENEWAL_SOURCES = ["pack", "whatsapp", "share", "desk", "letter"] as const;
export type RenewalSource = (typeof RENEWAL_SOURCES)[number];

export interface RenewalInput {
  /** A MEDICAL_PLANS id, or null when the plan is not in the tables. */
  planId: string | null;
  /** What the household pays a month now, in rand, as the renewal letter states it. */
  currentMonthlyZar: number;
  /** Total adults on the policy, including the main member. */
  adults: number;
  /** Child dependants. Priced at the child rate unless their ages put them over the scheme's child age. */
  children: number;
  /**
   * One age per child, when given. A child at or over the scheme's
   * childRateBelowAge pays the adult rate. Omit the whole list when ages are
   * unknown: the desk then prices every child at the child rate and says so.
   */
  childAges?: number[];
  /** Principal member's age, used only for a late-joiner penalty. */
  ageYears?: number;
  /** Creditable years of prior South African scheme cover. */
  creditableCoverYears?: number;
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

/**
 * The exact published-table arithmetic behind one monthly figure. Kept as a
 * pure value so the result can show every line the sum came from and a test
 * can prove the parts add up to the engine's total.
 */
export interface RenewalBreakdown {
  principalCents: number;
  /** Adult dependants other than the main member (spouse, partner). */
  adultDependants: number;
  /** Child dependants at or over the scheme's child age, charged the adult rate. */
  adultRatedChildren: number;
  adultRateCents: number;
  adultCents: number;
  /** Child dependants priced at the child rate (under the age limit, or ages not given). */
  childDependants: number;
  chargedChildren: number;
  /** Child dependants beyond the scheme's charged-child cap, covered free. */
  freeChildren: number;
  childRateCents: number;
  childCents: number;
  childRateBelowAge?: number;
  maxChargedChildren?: number;
  lateJoinerPct: number | null;
  lateJoinerCents: number | null;
  totalCents: number;
}

export type RenewalOutcome =
  | { status: "invalid"; message: string }
  | { status: "stale"; message: string }
  | {
      status: "priced";
      plan: MedicalPlan;
      adults: number;
      children: number;
      childAges?: number[];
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
      breakdown: RenewalBreakdown;
      alternatives: RenewalAlternative[];
      questions: string[];
    }
  | {
      status: "not-in-tables";
      adults: number;
      children: number;
      childAges?: number[];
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

function householdFor(input: RenewalInput): MedicalHousehold {
  return {
    adults: input.adults,
    children: input.children,
    ...(input.childAges !== undefined ? { childAges: input.childAges } : {}),
    ...(input.ageYears !== undefined && input.creditableCoverYears !== undefined
      ? { ageYears: input.ageYears, creditableCoverYears: input.creditableCoverYears }
      : {}),
  };
}

/**
 * Show the arithmetic from the published table: principal, adult dependants,
 * children at the child rate, the charged-child cap and the late-joiner line.
 * The total equals householdPremiumCents for the same household.
 */
export function renewalBreakdown(
  plan: MedicalPlan,
  household: Pick<
    RenewalInput,
    "adults" | "children" | "childAges" | "ageYears" | "creditableCoverYears"
  >,
): RenewalBreakdown {
  const adults = Math.max(1, Math.floor(household.adults));
  const children = Math.max(0, Math.floor(household.children));
  const limit = plan.childRateBelowAge;
  let adultRatedChildren = 0;
  let childDependants = 0;
  for (let index = 0; index < children; index += 1) {
    const age = household.childAges?.[index];
    if (limit !== undefined && age !== undefined && age >= limit) {
      adultRatedChildren += 1;
    } else if (household.childAges !== undefined && age === undefined) {
      adultRatedChildren += 1;
    } else {
      childDependants += 1;
    }
  }
  const adultDependants = adults - 1;
  const chargedChildren = Math.min(childDependants, plan.maxChargedChildren ?? childDependants);
  const freeChildren = childDependants - chargedChildren;
  const principalCents = toCents(plan.principalMonthlyZar);
  const adultRateCents = toCents(plan.adultDependantMonthlyZar);
  const childRateCents = toCents(plan.childMonthlyZar);
  const penalty = lateJoinerPenaltyCents(plan, householdFor({ ...household } as RenewalInput));
  const adultCents = adultRateCents * (adultDependants + adultRatedChildren);
  const childCents = childRateCents * chargedChildren;
  const totalCents = principalCents + (penalty?.cents ?? 0) + adultCents + childCents;
  return {
    principalCents,
    adultDependants,
    adultRatedChildren,
    adultRateCents,
    adultCents,
    childDependants,
    chargedChildren,
    freeChildren,
    childRateCents,
    childCents,
    ...(limit !== undefined ? { childRateBelowAge: limit } : {}),
    ...(plan.maxChargedChildren !== undefined
      ? { maxChargedChildren: plan.maxChargedChildren }
      : {}),
    lateJoinerPct: penalty ? penalty.pct : null,
    lateJoinerCents: penalty ? penalty.cents : null,
    totalCents,
  };
}

function alternativeFor(
  plan: MedicalPlan,
  household: MedicalHousehold,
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

export const LATE_JOINER_CAVEAT =
  "Late-joiner penalty not included: it depends on the main member's age and years of prior scheme cover. Add both above, or ask the scheme to confirm it.";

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
  if (input.childAges !== undefined) {
    if (!Array.isArray(input.childAges) || input.childAges.length !== children) {
      return {
        status: "invalid",
        message: "Enter one age for each child, or leave every child age blank.",
      };
    }
    if (
      input.childAges.some(
        (age) => !Number.isInteger(age) || age < 0 || age > RENEWAL_MAX_CHILD_AGE,
      )
    ) {
      return {
        status: "invalid",
        message: `Enter each child's age as a whole number from 0 to ${RENEWAL_MAX_CHILD_AGE}, or leave every child age blank.`,
      };
    }
  }
  const hasAge = input.ageYears !== undefined;
  const hasCover = input.creditableCoverYears !== undefined;
  if (hasAge !== hasCover) {
    return {
      status: "invalid",
      message:
        "Enter both the main member's age and years of prior scheme cover to include the late-joiner penalty, or leave both blank.",
    };
  }
  if (hasAge && hasCover) {
    if (
      !Number.isInteger(input.ageYears) ||
      (input.ageYears as number) < RENEWAL_MIN_AGE ||
      (input.ageYears as number) > RENEWAL_MAX_AGE
    ) {
      return {
        status: "invalid",
        message: `Enter the main member's age as a whole number from ${RENEWAL_MIN_AGE} to ${RENEWAL_MAX_AGE}.`,
      };
    }
    if (
      !Number.isInteger(input.creditableCoverYears) ||
      (input.creditableCoverYears as number) < 0 ||
      (input.creditableCoverYears as number) > RENEWAL_MAX_COVER_YEARS
    ) {
      return {
        status: "invalid",
        message: `Enter years of prior scheme cover as a whole number from 0 to ${RENEWAL_MAX_COVER_YEARS}.`,
      };
    }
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
  const household = householdFor(input);
  const currentPlans = MEDICAL_PLANS.filter((plan) => rateCardIsCurrent(plan, now));
  const alternatives = currentPlans
    .filter((plan) => plan.id !== planId)
    .map((plan) => alternativeFor(plan, household, currentCents))
    .sort(byMonthlyThenId);
  const childAgesField = input.childAges !== undefined ? { childAges: input.childAges } : {};

  if (!planId) {
    return {
      status: "not-in-tables",
      adults,
      children,
      ...childAgesField,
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

  const breakdown = renewalBreakdown(plan, input);
  const nextCents = householdPremiumCents(plan, household);
  const changeCents = nextCents - currentCents;
  return {
    status: "priced",
    plan,
    adults,
    children,
    ...childAgesField,
    currentMonthlyZar: toZar(currentCents),
    nextMonthlyZar: toZar(nextCents),
    nextAnnualZar: toZar(nextCents * 12),
    changeMonthlyZar: toZar(changeCents),
    changeAnnualZar: toZar(changeCents * 12),
    changePct: Math.round((changeCents / currentCents) * 1000) / 10,
    breakdown,
    alternatives,
    questions: questionsFor(plan),
  };
}

function signedChange(cents: number): string {
  if (cents === 0) return "unchanged";
  const direction = cents > 0 ? "up" : "down";
  return `${direction} ${formatZar(toZar(Math.abs(cents)))}`;
}

function breakdownNoteLines(breakdown: RenewalBreakdown, children: number): string[] {
  const lines: string[] = [];
  if (breakdown.freeChildren > 0) {
    lines.push(
      `Child cap: ${breakdown.chargedChildren} of ${breakdown.childDependants} children charged at ${formatZar(toZar(breakdown.childRateCents))} a month, ${breakdown.freeChildren} covered free.`,
    );
  }
  if (
    children > 0 &&
    breakdown.childRateBelowAge !== undefined &&
    breakdown.adultRatedChildren === 0
  ) {
    lines.push(
      `Child ages were not given: every child is priced at the child rate. A child aged ${breakdown.childRateBelowAge} or older pays the adult rate.`,
    );
  }
  if (breakdown.lateJoinerPct === null || breakdown.lateJoinerCents === null) {
    lines.push(LATE_JOINER_CAVEAT);
  } else {
    lines.push(
      `Includes late-joiner penalty: ${breakdown.lateJoinerPct}% of the principal (${formatZar(toZar(breakdown.lateJoinerCents))} a month).`,
    );
  }
  return lines;
}

/**
 * A short, deterministic switch pack for one renewal check. Catch first, no
 * account, no phone number and no decision id: only the fields named here.
 * Returns "" when the check has no figures to share.
 */
export function renewalShareText(outcome: RenewalOutcome): string {
  if (outcome.status === "priced") {
    const { plan, breakdown } = outcome;
    const household = renewalHouseholdLabel(outcome.adults, outcome.children);
    const lines = [
      `QuoteDesk renewal check: ${plan.scheme} ${plan.plan}`,
      `The catch: ${plan.finePrintCatch}`,
      `2027 monthly for ${household}: ${formatZar(outcome.nextMonthlyZar)} (published 2027 table)`,
      `You said you pay ${formatZar(outcome.currentMonthlyZar)} a month now: ${signedChange(toCents(outcome.changeMonthlyZar))} a month, ${signedChange(toCents(outcome.changeAnnualZar))} a year.`,
      `Premium maths: principal ${formatZar(toZar(breakdown.principalCents))} + adults ${formatZar(toZar(breakdown.adultCents))} + children ${formatZar(toZar(breakdown.childCents))}${breakdown.lateJoinerCents === null ? "" : ` + late-joiner ${formatZar(toZar(breakdown.lateJoinerCents))}`} = ${formatZar(outcome.nextMonthlyZar)} a month.`,
    ];
    lines.push(...breakdownNoteLines(breakdown, outcome.children));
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
    if (outcome.children > 0 && outcome.childAges === undefined) {
      lines.push(
        "Child ages were not given: every child is priced at the child rate. Check each plan's child age limit before switching.",
      );
    }
    lines.push(LATE_JOINER_CAVEAT);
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

/** One numbered, copyable checklist of the questions to ask the scheme. */
export function renewalQuestionsChecklist(questions: readonly string[]): string {
  if (questions.length === 0) return "";
  return [
    "Ask the scheme:",
    ...questions.map((question, index) => `${index + 1}. ${question}`),
  ].join("\n");
}

/** Validate a coarse landing token; anything unexpected is dropped, never echoed. */
export function parseRenewalSource(raw: string | null | undefined): RenewalSource | null {
  if (!raw) return null;
  return (RENEWAL_SOURCES as readonly string[]).includes(raw) ? (raw as RenewalSource) : null;
}

/**
 * Landing link that carries only the renewal page and a coarse source token:
 * no household details, premium, plan id or contact detail ever enters the URL.
 */
export function renewalLandingUrl(origin: string, source: RenewalSource = "pack"): string {
  const base = `${origin.replace(/\/+$/, "")}/renewal`;
  return `${base}?from=${source}`;
}

/** Switch pack text with the one-link landing footer appended. */
export function renewalPackText(
  text: string,
  origin: string,
  source: RenewalSource = "pack",
): string {
  if (!text) return "";
  return `${text}\n\nCheck yours: ${renewalLandingUrl(origin, source)}`;
}

/** A wa.me share link carrying the switch pack and a landing link to /renewal. */
export function buildRenewalWhatsAppUrl(text: string, origin: string): string {
  return `https://wa.me/?text=${encodeURIComponent(renewalPackText(text, origin, "whatsapp"))}`;
}
