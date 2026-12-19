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
  if (
    !Number.isFinite(principalCents) ||
    !Number.isFinite(annualRatePct) ||
    !Number.isFinite(monthlyPaymentCents) ||
    !Number.isFinite(months) ||
    !Number.isFinite(stepMonths) ||
    principalCents < 0 ||
    months <= 0 ||
    stepMonths <= 0
  )
    return [{ label: "Month 0", balanceZar: toZar(Math.max(0, principalCents || 0)) }];
  const monthlyRate = annualRatePct / 100 / 12;
  const points: BalancePoint[] = [{ label: "Month 0", balanceZar: toZar(principalCents) }];
  let balanceCents = principalCents;
  for (let month = 1; month <= months && balanceCents > 0; month += 1) {
    const interestCents = Math.round(balanceCents * monthlyRate);
    const dueCents = balanceCents + interestCents + monthlyFeeCents;
    // The final month settles whatever rounding left, as a real schedule does.
    const paymentCents = month === months ? dueCents : Math.min(monthlyPaymentCents, dueCents);
    balanceCents = dueCents - paymentCents;
    if (month % stepMonths === 0 || balanceCents <= 0) {
      points.push({ label: `Month ${month}`, balanceZar: toZar(Math.max(balanceCents, 0)) });
    }
  }
  return points;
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
  if (
    !Number.isFinite(principalCents) ||
    !Number.isFinite(annualRatePct) ||
    !Number.isFinite(monthlyPaymentCents) ||
    !Number.isFinite(months) ||
    principalCents <= 0 ||
    months <= 0
  )
    return 0;
  const monthlyRate = annualRatePct / 100 / 12;
  let balanceCents = principalCents;
  let totalCents = 0;
  for (let month = 1; month <= months && balanceCents > 0; month += 1) {
    const interestCents = Math.round(balanceCents * monthlyRate);
    const dueCents = balanceCents + interestCents + monthlyFeeCents;
    const paymentCents = month === months ? dueCents : Math.min(monthlyPaymentCents, dueCents);
    totalCents += paymentCents;
    balanceCents = dueCents - paymentCents;
  }
  return totalCents;
}

/** Monthly instalment in cents for an amortising loan (standard annuity formula). */
export function amortizedPaymentCents(
  principalCents: number,
  annualRatePct: number,
  months: number,
): number {
  // Direct-call guards: the schemas bound these in-app, but a zero/NaN term would otherwise
  // divide by zero into Infinity instalments that poison every downstream total.
  if (!Number.isFinite(principalCents) || principalCents <= 0) return 0;
  if (!Number.isFinite(months) || months <= 0) return 0;
  const monthlyRate =
    Number.isFinite(annualRatePct) && annualRatePct > 0 ? annualRatePct / 100 / 12 : 0;
  if (monthlyRate === 0) return Math.round(principalCents / months);
  return Math.round((principalCents * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -months)));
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
