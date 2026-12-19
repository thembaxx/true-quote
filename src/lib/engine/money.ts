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
  if (!Number.isFinite(zar)) return 0;
  return Math.round(zar * CENTS_PER_RAND);
}

/** Integer cents to a ZAR number with at most two decimals. */
export function toZar(cents: number): number {
  if (!Number.isFinite(cents)) return 0;
  return Math.round(cents) / CENTS_PER_RAND;
}

/** A whole percentage of a cents amount, such as the share of a bill a scheme pays. */
export function pctOfCents(cents: number, pct: number): number {
  if (!Number.isFinite(cents) || !Number.isFinite(pct)) return 0;
  return Math.round((cents * pct) / 100);
}

export interface BalancePoint {
  /** Snapshot label, e.g. "Month 12". */
  label: string;
  balanceZar: number;
}

// Card payoffs can take longer than a mortgage when payments barely cover interest.
export const MAX_SCHEDULE_MONTHS = 1200;

function validLoan(principal: number, rate: number, months: number): boolean {
  return (
    Number.isSafeInteger(principal) &&
    principal > 0 &&
    Number.isFinite(rate) &&
    rate >= 0 &&
    Number.isInteger(months) &&
    months > 0 &&
    months <= MAX_SCHEDULE_MONTHS
  );
}

// Multiply before dividing so a half-cent tie at a published rate rounds up.
// Keep finer precision for custom preview rates that are not whole basis points.
export function monthlyInterestCents(balance: number, annualRatePct: number): number {
  const bps = Math.round(annualRatePct * 100);
  if (bps / 100 === annualRatePct && Number.isSafeInteger(balance * bps)) {
    return Math.round((balance * bps) / 120_000);
  }
  return Math.round((balance * annualRatePct) / 1200);
}

// Both the chart and the quoted total must settle the same final rounding residue.
function simulate(
  principal: number,
  rate: number,
  payment: number,
  months: number,
  fee: number,
  snapshot?: (month: number, balance: number) => void,
): number | null {
  if (
    !validLoan(principal, rate, months) ||
    !Number.isSafeInteger(payment) ||
    payment < 0 ||
    !Number.isSafeInteger(fee) ||
    fee < 0
  )
    return null;
  let balance = principal;
  let total = 0;
  for (let month = 1; month <= months && balance > 0; month++) {
    const due = balance + monthlyInterestCents(balance, rate) + fee;
    if (!Number.isSafeInteger(due)) return null;
    const paid = month === months ? due : Math.min(payment, due);
    total += paid;
    if (!Number.isSafeInteger(total)) return null;
    balance = due - paid;
    snapshot?.(month, balance);
  }
  return total;
}

/**
 * Balance snapshots for a chart: simulate month by month (interest on the
 * opening balance, then the payment) and snapshot every `stepMonths`, always
 * ending at the settled balance. Deterministic integer-cent maths, the same
 * inputs the instalment figures are computed from.
 */
export function balanceTrend(
  principalCents: number,
  annualRatePct: number,
  monthlyPaymentCents: number,
  months: number,
  stepMonths: number,
  monthlyFeeCents = 0,
): BalancePoint[] {
  const opening = {
    label: "Month 0",
    balanceZar: Number.isSafeInteger(principalCents) ? toZar(Math.max(0, principalCents)) : 0,
  };
  if (!Number.isInteger(stepMonths) || stepMonths <= 0) return [opening];
  const points = [opening];
  const total = simulate(
    principalCents,
    annualRatePct,
    monthlyPaymentCents,
    months,
    monthlyFeeCents,
    (month, balance) => {
      if (month % stepMonths === 0 || balance === 0) {
        points.push({ label: `Month ${month}`, balanceZar: toZar(balance) });
      }
    },
  );
  return total === null ? [opening] : points;
}

/**
 * Exact total paid over the schedule `balanceTrend` plots, in cents: every month's payment
 * with the final month settling whatever rounding left, mirroring that simulation step for
 * step. Totals derived as instalment × months drift from this by the final month's
 * rounding residue — small, but a total that disagrees with its own trend is a wrong figure.
 */
export function scheduleTotalCents(
  principalCents: number,
  annualRatePct: number,
  monthlyPaymentCents: number,
  months: number,
  monthlyFeeCents = 0,
): number {
  return simulate(principalCents, annualRatePct, monthlyPaymentCents, months, monthlyFeeCents) ?? 0;
}

/** Monthly instalment in cents for an amortising loan (standard annuity formula). */
export function amortizedPaymentCents(
  principalCents: number,
  annualRatePct: number,
  months: number,
): number {
  if (!validLoan(principalCents, annualRatePct, months)) return 0;
  const monthlyRate = annualRatePct / 100 / 12;
  if (monthlyRate === 0) return Math.round(principalCents / months);
  // Avoid subtracting nearly equal numbers for rates close to zero.
  const denominator = -Math.expm1(-months * Math.log1p(monthlyRate));
  const payment = Math.round((principalCents * monthlyRate) / denominator);
  return Number.isSafeInteger(payment) ? payment : 0;
}

/**
 * Whether a provider name matches a person-named filter list. Matching is
 * on the normalised full name ("Discovery Health") or its first word
 * ("Discovery"), so a named provider narrows the search without the caller
 * needing the table's exact spelling.
 */
export function matchesProvider(name: string, providers?: readonly string[]): boolean {
  if (!providers || providers.length === 0) return true;
  const norm = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
  const wanted = providers.map(norm);
  return wanted.includes(norm(name)) || wanted.includes(norm(name.trim().split(/\s+/)[0] ?? ""));
}

/** Rounds a ZAR figure to two decimals. Percentages and shares only; money sums are cents. */
export const round2 = (n: number): number => Math.round(n * CENTS_PER_RAND) / CENTS_PER_RAND;

/**
 * Formats a number as South African rand, e.g. R2 500. Cents are shown only
 * when the amount has them, so a half-rand NCA fee stays R1 207.50 instead of
 * being rounded to a figure nobody was quoted, while whole-rand prices keep
 * their clean display.
 */
export function formatZar(amount: number): string {
  if (!Number.isFinite(amount)) amount = 0;
  const cents = Math.round(amount * CENTS_PER_RAND);
  const fractionDigits = ((cents % CENTS_PER_RAND) + CENTS_PER_RAND) % CENTS_PER_RAND === 0 ? 0 : 2;
  const text = new Intl.NumberFormat("en-ZA", {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(amount);
  // en-ZA groups with a space but writes the decimal as a comma; South African
  // financial documents (and this app's PDF schedule) use a full stop.
  return `R${fractionDigits === 2 ? text.replace(",", ".") : text}`;
}
