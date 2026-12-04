/** Rounds to 2 decimal places (cents). */
export const round2 = (n: number): number => Math.round(n * 100) / 100;

/** Monthly instalment for an amortising loan (standard annuity formula). */
export function amortizedPayment(principal: number, annualRatePct: number, months: number): number {
  const r = annualRatePct / 100 / 12;
  if (r === 0) return round2(principal / months);
  return round2((principal * r) / (1 - Math.pow(1 + r, -months)));
}

/** Formats a number as South African rand, e.g. R2 500. */
export function formatZar(amount: number): string {
  return `R${new Intl.NumberFormat("en-ZA", { maximumFractionDigits: 0 }).format(amount)}`;
}
