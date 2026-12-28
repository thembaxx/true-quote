import { creditCardLimitSearchSchema, creditCardSearchSchema } from "@/lib/inputs";
import { CREDIT_CARD_OFFERS } from "@/lib/data/credit-cards";
import {
  MAX_SCHEDULE_MONTHS,
  balanceTrend,
  formatZar,
  matchesProvider,
  monthlyInterestCents,
  toCents,
  toZar,
  type BalancePoint,
} from "./money";

export interface CreditCardOptionResult {
  offerId: string;
  lender: string;
  product: string;
  annualRatePct: number;
  monthlyFeeZar: number;
  monthlyPaymentZar: number;
  monthsToSettle: number;
  totalCostZar: number;
  totalRepayableZar: number;
  /** Absent when no budget was given: there is nothing to be within. */
  withinBudget?: boolean;
  finePrintCatch: string;
  effectiveFrom: string;
  rateCardVersion: string;
  sourceUrl: string | null;
  /** Balance snapshots while paying the fixed amount, month 0 to settlement. */
  balanceTrend: BalancePoint[];
}

/** Months and total cost of settling `balanceZar` paying `monthlyPaymentZar` a month. */
export function cardPayoff(
  offer: { annualRatePct: number; monthlyFeeZar: number },
  balanceZar: number,
  monthlyPaymentZar: number,
): { months: number; totalPaidCents: number; settleable: boolean } {
  const invalid = { months: 0, totalPaidCents: 0, settleable: false };
  if (
    !offer ||
    !Number.isFinite(offer.annualRatePct) ||
    offer.annualRatePct < 0 ||
    !Number.isFinite(offer.monthlyFeeZar) ||
    offer.monthlyFeeZar < 0
  )
    return invalid;
  const feeCents = toCents(offer.monthlyFeeZar);
  const paymentCents = toCents(monthlyPaymentZar);
  let balanceCents = toCents(balanceZar);
  if (
    ![feeCents, paymentCents, balanceCents].every(Number.isSafeInteger) ||
    balanceCents <= 0 ||
    paymentCents <= 0
  )
    return invalid;
  let totalPaidCents = 0;
  for (let month = 1; month <= MAX_SCHEDULE_MONTHS; month += 1) {
    const interestCents = monthlyInterestCents(balanceCents, offer.annualRatePct);
    const dueCents = balanceCents + interestCents + feeCents;
    if (!Number.isSafeInteger(dueCents)) return invalid;
    const paidCents = Math.min(paymentCents, dueCents);
    if (month === 1 && paidCents <= interestCents + feeCents && balanceCents > 0) {
      return { months: 0, totalPaidCents: 0, settleable: false };
    }
    totalPaidCents += paidCents;
    if (!Number.isSafeInteger(totalPaidCents)) return invalid;
    balanceCents = dueCents - paidCents;
    if (balanceCents <= 0) return { months: month, totalPaidCents, settleable: true };
  }
  return { months: MAX_SCHEDULE_MONTHS, totalPaidCents, settleable: false };
}

export interface CreditCardLimitResult {
  offerId: string;
  lender: string;
  product: string;
  monthlyFeeZar: number;
  initiationFeeZar?: number;
  firstYearZar?: number;
  maxLimitZar?: number;
  highlight: string;
  finePrintCatch: string;
  effectiveFrom: string;
  rateCardVersion: string;
  sourceUrl: string | null;
}

/**
 * Compare fees for a requested limit. Missing ceilings do not imply eligibility. No
 * spending, APR or settlement assumptions enter this comparison.
 */
export function searchCreditCards(input: {
  desiredLimitZar: number;
  providers?: string[];
  limit?: number;
}): {
  options: CreditCardLimitResult[];
  excludedCount: number;
  /** The wanted limit, echoed as a result figure so a heading can name it. */
  desiredLimitZar: number;
  /** The largest limit any card in this dataset can offer. */
  maxLimitZar: number;
  caveats: string[];
} {
  const parsed = creditCardLimitSearchSchema.safeParse(input);
  if (!parsed.success)
    return {
      options: [],
      excludedCount: CREDIT_CARD_OFFERS.length,
      desiredLimitZar: 0,
      maxLimitZar: Math.max(...CREDIT_CARD_OFFERS.map((o) => o.maxLimitZar ?? 0)),
      caveats: ["Check the card limit and filters, then try again."],
    };
  input = parsed.data;
  const eligible = CREDIT_CARD_OFFERS.filter(
    (o) => o.maxLimitZar === undefined || input.desiredLimitZar <= o.maxLimitZar,
  );
  const options = eligible
    .map((offer) => ({
      offerId: offer.id,
      lender: offer.issuer,
      product: offer.product,
      monthlyFeeZar: offer.monthlyFeeZar,
      ...(offer.initiationFeeZar === undefined
        ? {}
        : {
            initiationFeeZar: offer.initiationFeeZar,
            firstYearZar: toZar(
              toCents(offer.monthlyFeeZar) * 12 + toCents(offer.initiationFeeZar),
            ),
          }),
      maxLimitZar: offer.maxLimitZar,
      highlight: offer.highlight,
      finePrintCatch:
        offer.finePrintCatch +
        (offer.initiationFeeZar === undefined
          ? ""
          : " First-year fees before interest " +
            formatZar(toZar(toCents(offer.monthlyFeeZar) * 12 + toCents(offer.initiationFeeZar))) +
            "."),
      effectiveFrom: offer.effectiveFrom,
      rateCardVersion: offer.rateCardVersion,
      sourceUrl: offer.sourceUrl,
    }))
    .sort((a, b) => toCents(a.monthlyFeeZar) - toCents(b.monthlyFeeZar))
    .filter((option) => matchesProvider(option.lender, input.providers))
    .slice(0, input.limit);

  return {
    options,
    excludedCount: CREDIT_CARD_OFFERS.length - eligible.length,
    desiredLimitZar: input.desiredLimitZar,
    maxLimitZar: Math.max(...CREDIT_CARD_OFFERS.map((o) => o.maxLimitZar ?? 0)),
    caveats: [
      "Published monthly fees only. Limits and interest require assessment. Nedbank shows a starting fee.",
      "Opening charges are separate. Confirm your limit and rate with the bank.",
      `Showing ${options.length} of ${CREDIT_CARD_OFFERS.length} credit card fee schedules for a requested ${formatZar(input.desiredLimitZar)} limit.`,
    ],
  };
}

export function searchCreditCard(input: {
  balanceZar: number;
  monthlyPaymentZar: number;
  monthlyBudgetZar?: number;
  providers?: string[];
  limit?: number;
}): {
  options: CreditCardOptionResult[];
  excludedCount: number;
  neverSettlesCount: number;
  caveats: string[];
} {
  const parsed = creditCardSearchSchema.safeParse(input);
  if (!parsed.success)
    return {
      options: [],
      excludedCount: CREDIT_CARD_OFFERS.length,
      neverSettlesCount: 0,
      caveats: [
        "Check the card balance, monthly payment and any budget or filters, then try again.",
      ],
    };
  input = parsed.data;
  // A balance being paid down can sit below a card's minimum opening limit — the minimum
  // governs opening a new card at that limit, not settling what is already owed. Only a
  // balance above the card's maximum limit cannot be settled on it.
  const inRange = CREDIT_CARD_OFFERS.filter(
    (o) =>
      matchesProvider(o.issuer, input.providers) &&
      o.maxAnnualRatePct !== undefined &&
      !o.feeFrom &&
      (o.maxLimitZar === undefined || input.balanceZar <= o.maxLimitZar),
  );
  const options: CreditCardOptionResult[] = [];
  let neverSettlesCount = 0;
  for (const offer of inRange) {
    const annualRatePct = offer.maxAnnualRatePct;
    if (annualRatePct === undefined) continue;
    const payoff = cardPayoff(
      { annualRatePct, monthlyFeeZar: offer.monthlyFeeZar },
      input.balanceZar,
      input.monthlyPaymentZar,
    );
    if (!payoff.settleable) {
      neverSettlesCount += 1;
      continue;
    }
    const step = Math.max(1, Math.ceil(payoff.months / 12));
    options.push({
      offerId: offer.id,
      lender: offer.issuer,
      product: offer.product,
      annualRatePct: annualRatePct,
      monthlyFeeZar: offer.monthlyFeeZar,
      monthlyPaymentZar: Math.min(input.monthlyPaymentZar, toZar(payoff.totalPaidCents)),
      monthsToSettle: payoff.months,
      totalCostZar: toZar(payoff.totalPaidCents - toCents(input.balanceZar)),
      totalRepayableZar: toZar(payoff.totalPaidCents),
      ...(input.monthlyBudgetZar === undefined
        ? {}
        : {
            withinBudget:
              Math.min(input.monthlyPaymentZar, toZar(payoff.totalPaidCents)) <=
              input.monthlyBudgetZar,
          }),
      finePrintCatch:
        "Upper-rate scenario at " +
        annualRatePct +
        "% a year. Monthly interest, no new purchases or opening charge. Check my card statement uses your own terms.",
      effectiveFrom: offer.effectiveFrom,
      rateCardVersion: offer.rateCardVersion,
      sourceUrl: offer.sourceUrl,
      balanceTrend: balanceTrend(
        toCents(input.balanceZar),
        annualRatePct,
        toCents(input.monthlyPaymentZar),
        payoff.months,
        step,
        toCents(offer.monthlyFeeZar),
      ),
    });
  }
  options.sort((a, b) => toCents(a.totalCostZar) - toCents(b.totalCostZar));
  const filtered = options.slice(0, input.limit);

  return {
    options: filtered,
    excludedCount: CREDIT_CARD_OFFERS.length - inRange.length,
    neverSettlesCount,
    caveats: [
      "Only published rate ceilings with a fixed monthly fee can be modelled. Ask to check my card statement for your actual rate.",
      "Figures assume you pay the same amount every month and spend nothing more on the card.",
      "Paying only the minimum usually costs far more than paying a fixed amount: interest compounds on the outstanding balance.",
      `Showing ${filtered.length} of ${CREDIT_CARD_OFFERS.length} credit cards in this dataset.`,
    ],
  };
}
