import {
  CREDIT_LIFE_MONTHLY_PCT,
  CREDIT_OFFERS,
  NCA_INITIATION_CAP_ZAR,
  NCA_SERVICE_FEE_CAP_ZAR,
  type CreditOffer,
} from "@/lib/data/credit-offers";
import { amortizedPaymentCents, pctOfCents, toCents, toZar } from "./money";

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
  totalCostZar: number;
  withinBudget: boolean;
  finePrintCatch: string;
  /** Dataset vintage behind the rate; indicative rows cite no publisher document. */
  effectiveFrom: string;
  rateCardVersion: string;
  sourceUrl: string | null;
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
  const totalRepayableCents = monthlyTotalCents * termMonths + initiationCents;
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
    totalCostZar: toZar(totalRepayableCents - principalCents),
    finePrintCatch: offer.finePrintCatch,
    effectiveFrom: offer.effectiveFrom,
    rateCardVersion: offer.rateCardVersion,
    sourceUrl: offer.sourceUrl,
  };
}

export function searchCredit(input: {
  principalZar: number;
  termMonths: number;
  monthlyBudgetZar?: number;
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
        withinBudget:
          input.monthlyBudgetZar === undefined || opt.monthlyTotalZar <= input.monthlyBudgetZar,
      };
    })
    .sort((a, b) => toCents(a.totalCostZar) - toCents(b.totalCostZar));

  return {
    options,
    excludedCount: CREDIT_OFFERS.length - eligible.length,
    maxPrincipalZar: Math.max(...CREDIT_OFFERS.map((o) => o.maxPrincipalZar)),
    maxTermMonths: Math.max(...CREDIT_OFFERS.map((o) => o.maxTermMonths)),
    caveats: [
      "Indicative offers only. Final rates depend on an NCA affordability assessment and credit score.",
      `Initiation fee capped at R${NCA_INITIATION_CAP_ZAR} and service fee at R${NCA_SERVICE_FEE_CAP_ZAR} per month (NCA caps).`,
      "Credit life is a flat estimate of 0.06% of principal per month and is optional.",
    ],
  };
}
