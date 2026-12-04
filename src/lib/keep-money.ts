/** Keeps grouped rand amounts from breaking across lines in prose and cards. */
const MONEY_AMOUNT = /\bR\d[\d,.]*(?:\s+\d{3})+/g;

export function keepMoneyTogether(text: string): string {
  return text.replace(MONEY_AMOUNT, (amount) => amount.replace(/\s+/g, "\u00a0"));
}
