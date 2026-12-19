import { CREDIT_CARD_OFFERS, type CreditCardOffer } from "@/lib/data/credit-cards";
import {
  balanceTrend,
  formatZar,
  matchesProvider,
  toCents,
  toZar,
  type BalancePoint,
} from "./money";

/**
 * Simulation bound (100 years of months): a payment covering month-1 interest plus the fee
 * settles eventually, however slowly — classifying it "never settles" at a low cap would
 * misstate a payment that does, barely, cover the cost. 1200 iterations is still trivial.
 */
const MAX_MONTHS = 1200;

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
  offer: CreditCardOffer,
  balanceZar: number,
  monthlyPaymentZar: number,
): { months: number; totalPaidCents: number; settleable: boolean } {
  if (!offer) return { months: 0, totalPaidCents: 0, settleable: false };
  const safeBalance = Number.isFinite(balanceZar) ? Math.max(0, balanceZar) : 0;
  const safePayment = Number.isFinite(monthlyPaymentZar) ? Math.max(0, monthlyPaymentZar) : 0;
  const monthlyRate = (Number.isFinite(offer.annualRatePct) ? offer.annualRatePct : 0) / 100 / 12;
  const feeCents = toCents(offer.monthlyFeeZar);
  const paymentCents = toCents(safePayment);
  let balanceCents = toCents(safeBalance);
  let totalPaidCents = 0;
  for (let month = 1; month <= MAX_MONTHS; month += 1) {
    const interestCents = Math.round(balanceCents * monthlyRate);
    const dueCents = balanceCents + interestCents + feeCents;
    const paidCents = Math.min(paymentCents, dueCents);
    if (month === 1 && paidCents <= interestCents + feeCents && balanceCents > 0) {
      return { months: 0, totalPaidCents: 0, settleable: false };
    }
    totalPaidCents += paidCents;
    balanceCents = dueCents - paidCents;
    if (balanceCents <= 0) return { months: month, totalPaidCents, settleable: true };
  }
  return { months: MAX_MONTHS, totalPaidCents, settleable: false };
}

export interface CreditCardLimitResult {
  offerId: string;
  lender: string;
  product: string;
  annualRatePct: number;
  monthlyFeeZar: number;
  minLimitZar: number;
  maxLimitZar: number;
  highlight: string;
  finePrintCatch: string;
  effectiveFrom: string;
  rateCardVersion: string;
  sourceUrl: string | null;
}

/**
 * Cards that can offer a wanted limit, cheapest account fee first. No
 * payoff is modelled: what the holder spends is unknown, so interest is
 * reported as the rate a year and never turned into a total cost.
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
  input = (input ?? {}) as typeof input;
  if (!Number.isFinite(input.desiredLimitZar) || input.desiredLimitZar < 0)
    input.desiredLimitZar = 0;
  const eligible = CREDIT_CARD_OFFERS.filter(
    (o) => input.desiredLimitZar >= o.minLimitZar && input.desiredLimitZar <= o.maxLimitZar,
  );
  const options = eligible
    .map((offer) => ({
      offerId: offer.id,
      lender: offer.issuer,
      product: offer.product,
      annualRatePct: offer.annualRatePct,
      monthlyFeeZar: offer.monthlyFeeZar,
      minLimitZar: offer.minLimitZar,
      maxLimitZar: offer.maxLimitZar,
      highlight: offer.highlight,
      finePrintCatch: offer.finePrintCatch,
      effectiveFrom: offer.effectiveFrom,
      rateCardVersion: offer.rateCardVersion,
      sourceUrl: offer.sourceUrl,
    }))
    .sort(
      (a, b) =>
        toCents(a.monthlyFeeZar) - toCents(b.monthlyFeeZar) || a.annualRatePct - b.annualRatePct,
    )
    .filter((option) => matchesProvider(option.lender, input.providers))
    .slice(
      0,
      Number.isFinite(input.limit) && (input.limit as number) >= 0
        ? (input.limit as number)
        : undefined,
    );

  return {
    options,
    excludedCount: CREDIT_CARD_OFFERS.length - eligible.length,
    desiredLimitZar: input.desiredLimitZar,
    maxLimitZar: Math.max(...CREDIT_CARD_OFFERS.map((o) => o.maxLimitZar)),
    caveats: [
      "Indicative cards only. The limit you are offered depends on an affordability and credit assessment.",
      "Account fees are shown a month. Interest applies to amounts you spend or withdraw, at the rate a year shown.",
      `Showing ${options.length} of ${CREDIT_CARD_OFFERS.length} credit cards in this dataset that can offer a ${formatZar(input.desiredLimitZar)} limit.`,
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
  // A balance being paid down can sit below a card's minimum opening limit — the minimum
  // governs opening a new card at that limit, not settling what is already owed. Only a
  // balance above the card's maximum limit cannot be settled on it.
  const inRange = CREDIT_CARD_OFFERS.filter((o) => input.balanceZar <= o.maxLimitZar);
  const options: CreditCardOptionResult[] = [];
  let neverSettlesCount = 0;
  for (const offer of inRange) {
    const payoff = cardPayoff(offer, input.balanceZar, input.monthlyPaymentZar);
    if (!payoff.settleable) {
      neverSettlesCount += 1;
      continue;
    }
    const step = Math.max(1, Math.ceil(payoff.months / 12));
    options.push({
      offerId: offer.id,
      lender: offer.issuer,
      product: offer.product,
      annualRatePct: offer.annualRatePct,
      monthlyFeeZar: offer.monthlyFeeZar,
      monthlyPaymentZar: input.monthlyPaymentZar,
      monthsToSettle: payoff.months,
      totalCostZar: toZar(payoff.totalPaidCents - toCents(input.balanceZar)),
      totalRepayableZar: toZar(payoff.totalPaidCents),
      ...(input.monthlyBudgetZar === undefined
        ? {}
        : { withinBudget: input.monthlyPaymentZar <= input.monthlyBudgetZar }),
      finePrintCatch: offer.finePrintCatch,
      effectiveFrom: offer.effectiveFrom,
      rateCardVersion: offer.rateCardVersion,
      sourceUrl: offer.sourceUrl,
      balanceTrend: balanceTrend(
        toCents(input.balanceZar),
        offer.annualRatePct,
        toCents(input.monthlyPaymentZar),
        payoff.months,
        step,
        toCents(offer.monthlyFeeZar),
      ),
    });
  }
  options.sort((a, b) => toCents(a.totalCostZar) - toCents(b.totalCostZar));
  const filtered = options
    .filter((option) => matchesProvider(option.lender, input.providers))
    .slice(
      0,
      Number.isFinite(input.limit) && (input.limit as number) >= 0
        ? (input.limit as number)
        : undefined,
    );

  return {
    options: filtered,
    excludedCount: CREDIT_CARD_OFFERS.length - inRange.length,
    neverSettlesCount,
    caveats: [
      "Indicative cards only. The limit and rate depend on an affordability and credit assessment.",
      "Figures assume you pay the same amount every month and spend nothing more on the card.",
      "Paying only the minimum usually costs far more than paying a fixed amount: interest compounds on the outstanding balance.",
      `Showing ${filtered.length} of ${CREDIT_CARD_OFFERS.length} credit cards in this dataset.`,
    ],
  };
}
