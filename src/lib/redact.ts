/**
 * Small, exact redaction helpers for values that must not reach the replay log.
 *
 * This masks whole strings only. It never guesses at a number, because a bare
 * figure on the desk could be a premium rather than the detail being hidden.
 */

/** Short values would redact ordinary words, so only a plausible secret is masked. */
const MIN_SECRET_LENGTH = 4;

export function redactText(text: string, secrets: readonly string[]): string {
  return secrets
    .filter((secret) => secret.trim().length >= MIN_SECRET_LENGTH)
    .reduce((current, secret) => current.split(secret).join("[redacted]"), text);
}

/**
 * The exact date-of-birth strings a turn may repeat back. A full birth date
 * is an identifier, unlike the age derived from it (which an intake line may
 * carry and the engines legitimately use). Only dates attached to a
 * "date of birth" / "dateOfBirth" label are masked — an unlabelled date
 * could be a rate-card effective date, which belongs in the log.
 */
export function dobRedactions(text: string): string[] {
  const values = new Set<string>();
  const pattern =
    /\b(?:dateOfBirth|date of birth)\b[^\d]{0,12}(\d{4}-\d{2}-\d{2}|\d{1,2}[-/]\d{1,2}[-/]\d{4})/gi;

  for (const match of text.matchAll(pattern)) {
    const captured = match[1];
    if (!captured) continue;
    values.add(captured);
    // The respelled slash form, in case the model repeats the date that way.
    values.add(captured.replace(/-/g, "/"));
    values.add(captured.replace(/\//g, "-"));
  }

  return [...values];
}

/**
 * The exact rand strings a turn may repeat back from a submitted income.
 * Only the formatted, R-prefixed forms are masked: a bare number could be a
 * premium, and the budget the engines use is a different value anyway.
 */
export function incomeRedactions(text: string): string[] {
  const values = new Set<string>();
  const pattern = /\b(?:monthlyIncomeZar|monthly income)\b[^\dR]{0,12}(R\s?[\d\s\u00a0.,]+)/gi;

  for (const match of text.matchAll(pattern)) {
    const digits = match[1].replace(/\D/g, "");
    if (!digits) continue;

    const amount = Number(digits);
    if (!Number.isFinite(amount) || amount <= 0) continue;

    const grouped = new Intl.NumberFormat("en-ZA", { maximumFractionDigits: 0 }).format(amount);
    for (const candidate of [
      `R${grouped}`,
      `R${grouped.replace(/\u00a0/g, " ")}`,
      `R${grouped.replace(/\u00a0/g, ",")}`,
      `R${amount}`,
    ]) {
      values.add(candidate);
    }
  }

  return [...values];
}
