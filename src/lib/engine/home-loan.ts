import { homeLoanSearchSchema } from "@/lib/inputs";
import { HOME_LOAN_OFFERS, currentHomeLoans, type HomeLoanOffer } from "@/lib/data/home-loans";
import {
  MAX_SCHEDULE_MONTHS,
  amortizedPaymentCents,
  balanceTrend,
  matchesProvider,
  scheduleTotalCents,
  toCents,
  toZar,
  type BalancePoint,
} from "./money";

export interface HomeLoanOptionResult {
  offerId: string;
  lender: string;
  product: string;
  annualRatePct: number;
  monthlyInstalmentZar: number;
  monthlyFeeZar: number;
  initiationFeeZar: number;
  monthlyTotalZar: number;
  totalCostZar: number;
  totalRepayableZar: number;
  /** Absent when no budget was given: there is nothing to be within. */
  withinBudget?: boolean;
  finePrintCatch: string;
  effectiveFrom: string;
  rateCardVersion: string;
  sourceUrl: string | null;
  /** Yearly balance snapshots for a chart, month 0 to settlement. */
  balanceTrend: BalancePoint[];
  /** Same snapshots if the rate were 2 percentage points higher, instalment repriced. */
  balanceTrendRateUp: BalancePoint[];
}

export function homeLoanOption(
  offer: HomeLoanOffer,
  principalZar: number,
  termMonths: number,
): Omit<HomeLoanOptionResult, "withinBudget"> {
  if (!offer) return null as never;
  const safePrincipal = Number.isFinite(principalZar) ? Math.max(0, principalZar) : 0;
  const safeTerm =
    Number.isInteger(termMonths) && termMonths > 0 && termMonths <= MAX_SCHEDULE_MONTHS
      ? termMonths
      : 0;
  const principalCents = safeTerm ? toCents(safePrincipal) : 0;
  const instalmentCents = amortizedPaymentCents(principalCents, offer.annualRatePct, safeTerm);
  const feeCents = principalCents > 0 ? toCents(offer.monthlyFeeZar) : 0;
  const monthlyTotalCents = instalmentCents + feeCents;
  // Exact schedule total (final month settles the rounding residue), not instalment × term.
  const upfront = principalCents > 0 ? toCents(offer.initiationFeeZar) : 0;
  const totalRepayableCents =
    upfront +
    scheduleTotalCents(principalCents, offer.annualRatePct, monthlyTotalCents, safeTerm, feeCents);
  return {
    offerId: offer.id,
    lender: offer.lender,
    product: offer.product,
    annualRatePct: offer.annualRatePct,
    monthlyInstalmentZar: toZar(instalmentCents),
    monthlyFeeZar: toZar(feeCents),
    initiationFeeZar: toZar(upfront),
    monthlyTotalZar: toZar(monthlyTotalCents),
    totalCostZar: toZar(totalRepayableCents - principalCents),
    totalRepayableZar: toZar(totalRepayableCents),
    finePrintCatch: offer.finePrintCatch,
    effectiveFrom: offer.effectiveFrom,
    rateCardVersion: offer.rateCardVersion,
    sourceUrl: offer.sourceUrl,
    balanceTrend: balanceTrend(
      principalCents,
      offer.annualRatePct,
      monthlyTotalCents,
      safeTerm,
      12,
      feeCents,
    ),
    balanceTrendRateUp: balanceTrend(
      principalCents,
      offer.annualRatePct + 2,
      amortizedPaymentCents(principalCents, offer.annualRatePct + 2, safeTerm) + feeCents,
      safeTerm,
      12,
      feeCents,
    ),
  };
}

export function searchHomeLoan(input: {
  principalZar: number;
  termMonths: number;
  monthlyBudgetZar?: number;
  providers?: string[];
  limit?: number;
}): {
  options: HomeLoanOptionResult[];
  excludedCount: number;
  maxPrincipalZar: number;
  maxTermMonths: number;
  caveats: string[];
} {
  const parsed = homeLoanSearchSchema.safeParse(input);
  if (!parsed.success) {
    return {
      options: [],
      excludedCount: HOME_LOAN_OFFERS.length,
      maxPrincipalZar: Math.max(...HOME_LOAN_OFFERS.map((o) => o.maxPrincipalZar)),
      maxTermMonths: Math.max(...HOME_LOAN_OFFERS.map((o) => o.maxTermMonths)),
      caveats: [
        "Check the loan amount, term in whole months and any budget or filters, then try again.",
      ],
    };
  }
  input = parsed.data;
  const eligible = currentHomeLoans().filter(
    (o) =>
      input.principalZar >= o.minPrincipalZar &&
      input.principalZar <= o.maxPrincipalZar &&
      input.termMonths >= o.minTermMonths &&
      input.termMonths <= o.maxTermMonths,
  );
  const options = eligible
    .map((o) => {
      const opt = homeLoanOption(o, input.principalZar, input.termMonths);
      return {
        ...opt,
        ...(input.monthlyBudgetZar === undefined
          ? {}
          : { withinBudget: opt.monthlyTotalZar <= input.monthlyBudgetZar }),
      };
    })
    .sort((a, b) => toCents(a.totalCostZar) - toCents(b.totalCostZar))
    .filter((option) => matchesProvider(option.lender, input.providers))
    .slice(0, input.limit);

  return {
    options,
    excludedCount: HOME_LOAN_OFFERS.length - eligible.length,
    maxPrincipalZar: Math.max(...HOME_LOAN_OFFERS.map((o) => o.maxPrincipalZar)),
    maxTermMonths: Math.max(...HOME_LOAN_OFFERS.map((o) => o.maxTermMonths)),
    caveats: [
      "Published fees for new individual loans. The same dated prime rate is held constant, with monthly interest. These scenarios cannot identify your cheapest lender.",
      "Bond registration, transfer duty and attorney costs are not in these figures.",
      "The initiation fee is paid upfront. Daily accrual, insurance and rate changes can alter payments. For Absa or your own terms, ask to check my home loan quote.",
      `Showing ${options.length} of ${HOME_LOAN_OFFERS.length} fee schedules. Amount and term limits describe the calculator only.`,
    ],
  };
}
