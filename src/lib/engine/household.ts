import { searchMedicalYear } from "./medical";
import { searchInsurance, type InsuranceQuote } from "./insurance";
import { searchCredit, type CreditOptionResult } from "./credit";
import { toCents, toZar } from "./money";
import type { MedicalYearOption } from "./medical";
import type { InsuranceProduct } from "@/lib/data/insurance-plans";

const MONTHS_PER_YEAR = 12;

/** One priced line in the household total. Field names match the offer card props. */
export interface HouseholdPart {
  category: "medical" | "insurance" | "credit";
  productId: string;
  provider: string;
  name: string;
  /** What this line costs every month. */
  monthlyZar: number;
  /** What this line costs over twelve months, including its own once-off and care costs. */
  annualZar: number;
  finePrintCatch: string;
}

export interface HouseholdInput {
  children: number;
  /** Ages of the child dependants, one per child (schema-enforced). */
  childAges?: number[];
  /** Total adults on the policy, including the main member. */
  adults?: number;
  /** Principal member's age and prior cover, for the late-joiner penalty. */
  ageYears?: number;
  creditableCoverYears?: number;
  monthlyBudgetZar: number;
  gpVisitsPerYear?: number;
  specialistVisitsPerYear?: number;
  chronicMonthlyZar?: number;
  admissionsPerYear?: number;
  insurance?: { product: InsuranceProduct; sumInsuredZar: number; ageYears: number };
  loan?: { principalZar: number; termMonths: number };
}

export interface HouseholdResult {
  parts: HouseholdPart[];
  /** Sum of the cheapest option in each requested category. */
  monthlyTotalZar: number;
  annualTotalZar: number;
  withinBudget: boolean;
  budgetGapZar: number;
  /**
   * Requested categories that could not be priced. The totals exclude them, so
   * the answer must say so before it shows a figure.
   */
  unpriced: Array<{ category: "medical" | "insurance" | "credit"; reason: string }>;
  caveats: string[];
}

function medicalPart(option: MedicalYearOption): HouseholdPart {
  return {
    category: "medical",
    productId: option.planId,
    provider: option.scheme,
    name: option.plan,
    monthlyZar: option.monthlyPremiumZar,
    annualZar: option.annualTotalZar,
    finePrintCatch: option.finePrintCatch,
  };
}

function insurancePart(quote: InsuranceQuote): HouseholdPart {
  return {
    category: "insurance",
    productId: quote.planId,
    provider: quote.provider,
    name: quote.plan,
    monthlyZar: quote.monthlyPremiumZar,
    // No claims gap is modelled for insurance, so a year is twelve premiums.
    annualZar: toZar(toCents(quote.monthlyPremiumZar) * MONTHS_PER_YEAR),
    finePrintCatch: quote.finePrintCatch,
  };
}

function creditPart(option: CreditOptionResult, termMonths: number): HouseholdPart {
  // What the loan actually costs over the next twelve months: a loan that ends inside the
  // year counts only the instalments paid in it, not twelve instalments it never charges.
  const monthsInYear = Math.min(Math.max(termMonths, 0), MONTHS_PER_YEAR);
  return {
    category: "credit",
    productId: option.offerId,
    provider: option.lender,
    name: option.product,
    monthlyZar: option.monthlyTotalZar,
    annualZar: toZar(
      toCents(option.monthlyTotalZar) * monthsInYear + toCents(option.initiationFeeZar),
    ),
    finePrintCatch: option.finePrintCatch,
  };
}

/** Eligible alternatives in the same order the original household quote uses. */
export function householdOptions(input: HouseholdInput) {
  input = (input ?? {}) as HouseholdInput;
  if (!Number.isFinite(input.children)) input.children = 0;
  if (input.children < 0) input.children = 0;
  if (!Number.isFinite(input.monthlyBudgetZar)) input.monthlyBudgetZar = 0;
  const options: Record<HouseholdPart["category"], HouseholdPart[]> = {
    medical: [],
    insurance: [],
    credit: [],
  };
  const unpriced: HouseholdResult["unpriced"] = [];
  const caveats: string[] = [];

  const medical = searchMedicalYear({
    children: input.children,
    childAges: input.childAges,
    adults: input.adults,
    ageYears: input.ageYears,
    creditableCoverYears: input.creditableCoverYears,
    gpVisitsPerYear: input.gpVisitsPerYear,
    specialistVisitsPerYear: input.specialistVisitsPerYear,
    chronicMonthlyZar: input.chronicMonthlyZar,
    admissionsPerYear: input.admissionsPerYear,
  }).options;
  options.medical = medical.map(medicalPart);

  if (!medical.length) {
    unpriced.push({ category: "medical", reason: "No medical plan matched this household." });
    caveats.push("No medical plan matched this household, so the total omits medical aid.");
  }

  if (input.insurance) {
    options.insurance = searchInsurance(input.insurance).quotes.map(insurancePart);
    if (!options.insurance.length) {
      unpriced.push({ category: "insurance", reason: "No insurance quote matched this cover." });
      caveats.push("No insurance quote matched, so the total omits insurance.");
    }
  }

  const loan = input.loan;
  if (loan) {
    options.credit = searchCredit(loan).options.map((option) =>
      creditPart(option, loan.termMonths),
    );
    if (!options.credit.length) {
      unpriced.push({ category: "credit", reason: "No loan offer matched this amount and term." });
      caveats.push("No loan offer matched, so the total omits credit.");
    }
  }

  return { options, unpriced, caveats };
}

export function sumHouseholdParts(parts: readonly HouseholdPart[], monthlyBudgetZar: number) {
  const safeParts = Array.isArray(parts) ? parts : [];
  const safeBudget = Number.isFinite(monthlyBudgetZar) ? monthlyBudgetZar : 0;
  const monthlyTotalCents = safeParts.reduce(
    (sum, part) => sum + toCents(part?.monthlyZar ?? 0),
    0,
  );
  const annualTotalCents = safeParts.reduce((sum, part) => sum + toCents(part?.annualZar ?? 0), 0);
  const budgetGapCents = toCents(safeBudget) - monthlyTotalCents;
  return {
    monthlyTotalZar: toZar(monthlyTotalCents),
    annualTotalZar: toZar(annualTotalCents),
    withinBudget: budgetGapCents >= 0,
    budgetGapZar: toZar(budgetGapCents),
  };
}

/** The original tool result still returns one option per category, not every alternative. */
export function householdTotal(input: HouseholdInput): HouseholdResult {
  input = (input ?? {}) as HouseholdInput;
  if (!Number.isFinite(input.children)) input.children = 0;
  if (input.children < 0) input.children = 0;
  if (!Number.isFinite(input.monthlyBudgetZar)) input.monthlyBudgetZar = 0;
  const { options, unpriced, caveats } = householdOptions(input);
  const parts = Object.values(options).flatMap(([first]) => (first ? [first] : []));
  return {
    parts,
    ...sumHouseholdParts(parts, input.monthlyBudgetZar),
    unpriced,
    caveats: [
      "Each line is the cheapest option the matching search tool returned, so the total moves when any one category changes.",
      "The annual total adds what each line costs over the next twelve months: medical aid includes the expected care gap, a loan ending inside the year counts only the instalments paid in it plus its initiation fee, and insurance assumes no claims.",
      "Three indicative figures added together are still indicative. Final premiums require underwriting and an affordability check.",
      ...caveats,
    ],
  };
}
