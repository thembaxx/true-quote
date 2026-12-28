/**
 * Credit vertical catalog fragment (personal loans, credit cards, home loans).
 * Loaded on demand when toolsForText() returns a credit tool.
 */

import "@/lib/zod-jitless";
import { z } from "zod";
import { zarAmount, pctAmount, offerCardBase } from "./shared";

export const creditComponents = {
  PersonalLoanCard: {
    props: z.object({
      ...offerCardBase,
      finePrintCatch: z.string().max(300),
      annualRatePct: pctAmount.optional(),
      monthlyInstalmentZar: zarAmount.optional(),
      monthlyServiceFeeZar: zarAmount.optional(),
      monthlyCreditLifeZar: zarAmount.optional(),
      initiationFeeZar: zarAmount.optional(),
      totalCostZar: zarAmount.optional(),
      totalRepayableZar: zarAmount.optional(),
    }),
    description:
      "One personal loan offer from calculateCreditOptions. The monthly total heroes, then a breakdown bar splits it into instalment, service fee and credit life. finePrintCatch is REQUIRED. Shortlist is built in.",
  },
  CreditCardLimitCard: {
    props: z.object({
      ...offerCardBase,
      finePrintCatch: z.string().max(300),
      annualRatePct: pctAmount.optional(),
      monthlyFeeZar: zarAmount.optional(),
      minLimitZar: zarAmount.optional(),
      maxLimitZar: zarAmount.optional(),
      desiredLimitZar: zarAmount.optional(),
    }),
    description:
      "One bank's credit card from searchCreditCards, for a wanted limit. The account fee a month heroes, then a limit-range bar marks the wanted limit inside the range this card can offer. finePrintCatch is REQUIRED. Shortlist is built in.",
  },
  CreditCardPayoffCard: {
    props: z.object({
      ...offerCardBase,
      finePrintCatch: z.string().max(300),
      annualRatePct: pctAmount.optional(),
      monthlyFeeZar: zarAmount.optional(),
      monthsToSettle: z.number().int().min(0).max(1200).optional(),
      totalCostZar: zarAmount.optional(),
      totalRepayableZar: zarAmount.optional(),
    }),
    description:
      "One credit card payoff offer from calculateCreditCardOptions. The fixed monthly payment heroes, then the cost to settle spotlights totalCostZar over monthsToSettle. finePrintCatch is REQUIRED. Shortlist is built in.",
  },
  HomeLoanCard: {
    props: z.object({
      initiationFeeZar: zarAmount.optional(),
      ...offerCardBase,
      finePrintCatch: z.string().max(300),
      annualRatePct: pctAmount.optional(),
      monthlyFeeZar: zarAmount.optional(),
      totalCostZar: zarAmount.optional(),
      totalRepayableZar: zarAmount.optional(),
    }),
    description:
      "One home loan (bond) offer from calculateHomeLoanOptions. The monthly total heroes, then the total cost of credit spotlights totalCostZar. finePrintCatch is REQUIRED. Shortlist is built in.",
  },
} as const;
