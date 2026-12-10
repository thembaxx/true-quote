import { HOME_LOAN_OFFERS, type HomeLoanOffer } from "@/lib/data/home-loans";
import {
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
  const principalCents = toCents(principalZar);
  const instalmentCents = amortizedPaymentCents(principalCents, offer.annualRatePct, termMonths);
  const feeCents = toCents(offer.monthlyFeeZar);
  const monthlyTotalCents = instalmentCents + feeCents;
  // Exact schedule total (final month settles the rounding residue), not instalment × term.
  const totalRepayableCents = scheduleTotalCents(
    principalCents,
    offer.annualRatePct,
    monthlyTotalCents,
    termMonths,
    feeCents,
  );
  return {
    offerId: offer.id,
    lender: offer.lender,
    product: offer.product,
    annualRatePct: offer.annualRatePct,
    monthlyInstalmentZar: toZar(instalmentCents),
    monthlyFeeZar: toZar(feeCents),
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
      termMonths,
      12,
      feeCents,
    ),
    balanceTrendRateUp: balanceTrend(
      principalCents,
      offer.annualRatePct + 2,
      amortizedPaymentCents(principalCents, offer.annualRatePct + 2, termMonths) + feeCents,
      termMonths,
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
  const eligible = HOME_LOAN_OFFERS.filter(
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
      "Indicative offers only. Final rates depend on a credit assessment and a valuation of the property.",
      "Bond registration, transfer duty and attorney costs are not in these figures.",
      "Rates are prime-linked in this dataset: when prime moves, the instalment moves with it.",
      `Showing ${options.length} of ${HOME_LOAN_OFFERS.length} home loan offers in this dataset.`,
    ],
  };
}
