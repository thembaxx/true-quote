import {
  CREDIT_LIFE_MONTHLY_PCT,
  CREDIT_OFFERS,
  NCA_INITIATION_CAP_ZAR,
  NCA_SERVICE_FEE_CAP_ZAR,
  type CreditOffer,
} from "@/lib/data/credit-offers";
import { amortizedPayment, round2 } from "./money";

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
}

export function creditOption(offer: CreditOffer, principal: number, termMonths: number) {
  const monthlyInstalmentZar = amortizedPayment(principal, offer.annualRatePct, termMonths);
  const initiationFeeZar = round2(Math.min(offer.initiationFeeZar, NCA_INITIATION_CAP_ZAR));
  const monthlyServiceFeeZar = round2(Math.min(offer.serviceFeeZar, NCA_SERVICE_FEE_CAP_ZAR));
  const monthlyCreditLifeZar = round2((principal * CREDIT_LIFE_MONTHLY_PCT) / 100);
  const monthlyTotalZar = round2(monthlyInstalmentZar + monthlyServiceFeeZar + monthlyCreditLifeZar);
  const totalRepayable = monthlyTotalZar * termMonths + initiationFeeZar;
  return {
    offerId: offer.id,
    lender: offer.lender,
    product: offer.product,
    annualRatePct: offer.annualRatePct,
    monthlyInstalmentZar,
    monthlyServiceFeeZar,
    monthlyCreditLifeZar,
    monthlyTotalZar,
    initiationFeeZar,
    totalCostZar: round2(totalRepayable - principal),
    finePrintCatch: offer.finePrintCatch,
  };
}

export function searchCredit(input: {
  principalZar: number;
  termMonths: number;
  monthlyBudgetZar?: number;
}): { options: CreditOptionResult[]; excludedCount: number; caveats: string[] } {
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
        withinBudget: input.monthlyBudgetZar === undefined || opt.monthlyTotalZar <= input.monthlyBudgetZar,
      };
    })
    .sort((a, b) => a.totalCostZar - b.totalCostZar);

  return {
    options,
    excludedCount: CREDIT_OFFERS.length - eligible.length,
    caveats: [
      "Indicative offers only. Final rates depend on an NCA affordability assessment and credit score.",
      `Initiation fee capped at R${NCA_INITIATION_CAP_ZAR} and service fee at R${NCA_SERVICE_FEE_CAP_ZAR} per month (NCA caps).`,
      "Credit life is a flat estimate of 0.06% of principal per month and is optional.",
    ],
  };
}
