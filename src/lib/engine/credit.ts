import {
  CREDIT_LIFE_MONTHLY_PCT,
  CREDIT_OFFERS,
  NCA_INITIATION_CAP_ZAR,
  NCA_SERVICE_FEE_CAP_ZAR,
  type CreditOffer,
} from "@/lib/data/credit-offers";
import {
  amortizedPaymentCents,
  balanceTrend,
  matchesProvider,
  pctOfCents,
  scheduleTotalCents,
  toCents,
  toZar,
  type BalancePoint,
} from "./money";

export interface CreditOptionResult {
  offerId: string;
  lender: string;
  product: string;
  annualRatePct: number;
  monthlyInstalmentZar: number;
  monthlyServiceFeeZar: number;
  monthlyCreditLifeZar: number;
  monthlyTotalZar: number;
  initiationFeeZar: number;
  /** The once-off initiation fee, sized as the card's quantified impact when owed. */
  impactZar?: number;
  impactLabel?: string;
  totalCostZar: number;
  totalRepayableZar: number;
  /** Absent when no budget was given: there is nothing to be within. */
  withinBudget?: boolean;
  finePrintCatch: string;
  /** Dataset vintage behind the rate; indicative rows cite no publisher document. */
  effectiveFrom: string;
  rateCardVersion: string;
  sourceUrl: string | null;
  /** Balance snapshots for a chart, month 0 to the end of the term. */
  balanceTrend: BalancePoint[];
}

export function creditOption(offer: CreditOffer, principal: number, termMonths: number) {
  const principalCents = toCents(principal);
  const instalmentCents = amortizedPaymentCents(principalCents, offer.annualRatePct, termMonths);
  // The NCA caps are a ceiling on the quoted fee, applied before anything is summed.
  const initiationCents = Math.min(
    toCents(offer.initiationFeeZar),
    toCents(NCA_INITIATION_CAP_ZAR),
  );
  const serviceCents = Math.min(toCents(offer.serviceFeeZar), toCents(NCA_SERVICE_FEE_CAP_ZAR));
  const creditLifeCents = pctOfCents(principalCents, CREDIT_LIFE_MONTHLY_PCT);
  const monthlyTotalCents = instalmentCents + serviceCents + creditLifeCents;
  // Exact schedule total (final month settles the rounding residue), not instalment × term.
  const totalRepayableCents =
    scheduleTotalCents(
      principalCents,
      offer.annualRatePct,
      monthlyTotalCents,
      termMonths,
      serviceCents + creditLifeCents,
    ) + initiationCents;
  return {
    offerId: offer.id,
    lender: offer.lender,
    product: offer.product,
    annualRatePct: offer.annualRatePct,
    monthlyInstalmentZar: toZar(instalmentCents),
    monthlyServiceFeeZar: toZar(serviceCents),
    monthlyCreditLifeZar: toZar(creditLifeCents),
    monthlyTotalZar: toZar(monthlyTotalCents),
    initiationFeeZar: toZar(initiationCents),
    ...(initiationCents > 0
      ? { impactZar: toZar(initiationCents), impactLabel: "Initiation fee once-off" }
      : {}),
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
      Math.max(1, Math.ceil(termMonths / 8)),
      serviceCents + creditLifeCents,
    ),
  };
}

export function searchCredit(input: {
  principalZar: number;
  termMonths: number;
  monthlyBudgetZar?: number;
  providers?: string[];
  limit?: number;
}): {
  options: CreditOptionResult[];
  excludedCount: number;
  /** The largest amount and longest term any current lender prices. */
  maxPrincipalZar: number;
  maxTermMonths: number;
  caveats: string[];
} {
  const eligible = CREDIT_OFFERS.filter(
    (o) =>
      input.principalZar >= o.minPrincipalZar &&
      input.principalZar <= o.maxPrincipalZar &&
      input.termMonths <= o.maxTermMonths,
  );
  const options = eligible
    .map((o) => {
      const opt = creditOption(o, input.principalZar, input.termMonths);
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
    excludedCount: CREDIT_OFFERS.length - eligible.length,
    maxPrincipalZar: Math.max(...CREDIT_OFFERS.map((o) => o.maxPrincipalZar)),
    maxTermMonths: Math.max(...CREDIT_OFFERS.map((o) => o.maxTermMonths)),
    caveats: [
      "Indicative offers only. Final rates depend on an NCA affordability assessment and credit score.",
      `Initiation fee capped at R${NCA_INITIATION_CAP_ZAR} and service fee at R${NCA_SERVICE_FEE_CAP_ZAR} per month (NCA caps).`,
      "Credit life is a flat estimate of 0.06% of principal per month and is optional.",
      `Showing ${options.length} of ${CREDIT_OFFERS.length} personal loan offers in this dataset.`,
    ],
  };
}
