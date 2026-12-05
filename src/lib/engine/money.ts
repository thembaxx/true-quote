/**
 * Money kernel for the four engines.
 *
 * An amount is an integer number of cents the whole time it is being computed and becomes a
 * ZAR number only where it leaves an engine, so a total is exactly the sum of its parts and
 * twelve premiums are exactly twelve premiums. The tool schemas bound every input at
 * 100 000 000 ZAR (1e10 cents), well inside Number.MAX_SAFE_INTEGER.
 */

export const CENTS_PER_RAND = 100;

/** A rate-table ZAR figure to integer cents. */
export function toCents(zar: number): number {
  return Math.round(zar * CENTS_PER_RAND);
}

/** Integer cents to a ZAR number with at most two decimals. */
export function toZar(cents: number): number {
  return Math.round(cents) / CENTS_PER_RAND;
}

/** A whole percentage of a cents amount, such as the share of a bill a scheme pays. */
export function pctOfCents(cents: number, pct: number): number {
  return Math.round((cents * pct) / 100);
}

/** Monthly instalment in cents for an amortising loan (standard annuity formula). */
export function amortizedPaymentCents(
  principalCents: number,
  annualRatePct: number,
  months: number,
): number {
  const monthlyRate = annualRatePct / 100 / 12;
  if (monthlyRate === 0) return Math.round(principalCents / months);
  return Math.round((principalCents * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -months)));
}

/** Rounds a ZAR figure to two decimals. Percentages and shares only; money sums are cents. */
export const round2 = (n: number): number => Math.round(n * CENTS_PER_RAND) / CENTS_PER_RAND;

/** Formats a number as South African rand, e.g. R2 500. */
export function formatZar(amount: number): string {
  return `R${new Intl.NumberFormat("en-ZA", { maximumFractionDigits: 0 }).format(amount)}`;
}
