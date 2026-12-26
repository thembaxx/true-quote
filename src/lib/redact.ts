/**
 * Small, exact redaction helpers for values that must not reach the replay log.
 *
 * This masks whole strings only. It never guesses at a number, because a bare
 * figure on the desk could be a premium rather than the detail being hidden.
 */

/** Short values would redact ordinary words, so only a plausible secret is masked. */
const MIN_SECRET_LENGTH = 4;

export function redactText(text: string, secrets: readonly string[]): string {
  if (!secrets.length) return text;
  return secrets
    .filter((secret) => secret.trim().length >= MIN_SECRET_LENGTH)
    .sort((a, b) => b.length - a.length)
    .reduce((current, secret) => current.split(secret).join("[redacted]"), text);
}

/**
 * The exact date-of-birth strings a turn may repeat back. A full birth date
 * is an identifier, unlike the age derived from it (which an intake line may
 * carry and the engines legitimately use). Only dates attached to a
 * "date of birth" / "dateOfBirth" label are masked — an unlabelled date
 * could be a rate-card effective date, which belongs in the log.
 */
const MONTH_NUMBER: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

const MONTH_NAME =
  "january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec";

export function dobRedactions(text: string): string[] {
  const values = new Set<string>();
  const addDate = (captured: string): void => {
    values.add(captured);
    // The respelled slash form, in case the model repeats the date that way.
    values.add(captured.replace(/-/g, "/"));
    values.add(captured.replace(/\//g, "-"));
  };
  // The label set mirrors the intake parser's (intake.ts statedDateOfBirth), prose forms
  // included: a date the desk itself recognises as a birth date must redact in every shape
  // the desk recognises it, not only in the two numeric ones.
  const label = String.raw`(?:dateOfBirth|date of birth|d\.?o\.?b\.?|born)(?![a-z])`;

  const numeric = new RegExp(
    String.raw`\b${label}[^\d]{0,12}(\d{4}[-/]\d{2}[-/]\d{2}|\d{1,2}[-/]\d{1,2}[-/]\d{4})`,
    "gi",
  );
  for (const match of text.matchAll(numeric)) {
    if (match[1]) addDate(match[1]);
  }

  const proseDmy = new RegExp(
    String.raw`\b${label}[^\d]{0,12}?(\d{1,2})(?:st|nd|rd|th)?\s+(${MONTH_NAME})\.?\s+(\d{4})`,
    "gi",
  );
  for (const match of text.matchAll(proseDmy)) {
    if (!match[1] || !match[2] || !match[3]) continue;
    values.add(match[0].slice(match[0].toLowerCase().indexOf(match[1].toLowerCase())));
    const month = MONTH_NUMBER[match[2].toLowerCase().slice(0, 3)];
    if (month) {
      addDate(`${match[3]}-${String(month).padStart(2, "0")}-${match[1].padStart(2, "0")}`);
    }
  }

  const proseMdy = new RegExp(
    String.raw`\b${label}[A-Za-z ,:]{0,12}?(${MONTH_NAME})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})`,
    "gi",
  );
  for (const match of text.matchAll(proseMdy)) {
    if (!match[1] || !match[2] || !match[3]) continue;
    values.add(match[0].slice(match[0].toLowerCase().indexOf(match[1].toLowerCase())));
    const month = MONTH_NUMBER[match[1].toLowerCase().slice(0, 3)];
    if (month) {
      addDate(`${match[3]}-${String(month).padStart(2, "0")}-${match[2].padStart(2, "0")}`);
    }
  }

  return [...values];
}

/**
 * The exact rand strings a turn may repeat back from a submitted income.
 * Include common currency spacing variants and bare amounts in prose.
 * Numeric tool results are handled separately by the journal.
 */
export function incomeRedactions(text: string): string[] {
  const values = new Set<string>();
  const addAmount = (amount: number): void => {
    const grouped = new Intl.NumberFormat("en-ZA", { maximumFractionDigits: 0 }).format(amount);
    for (const candidate of [
      grouped,
      grouped.replace(/\u00a0/g, " "),
      grouped.replace(/\u00a0/g, ","),
      String(amount),
    ]) {
      values.add(`R${candidate}`);
      values.add(`R ${candidate}`);
      if (amount >= 1000) values.add(candidate);
    }
  };

  const pattern = /\b(?:monthlyIncomeZar|monthly income)\b[^\dR]{0,12}(R\s?[\d\s\u00a0.,]+)/gi;

  for (const match of text.matchAll(pattern)) {
    const raw = match[1].replace(/[\s\u00a0.,]+$/, "");
    if (!raw) continue;
    values.add(raw);
    const wholePart = raw.replace(/[.,]\d{1,2}$/, "");
    const digits = wholePart.replace(/\D/g, "");
    if (!digits) continue;

    const amount = Number(digits);
    if (!Number.isFinite(amount) || amount <= 0) continue;

    addAmount(amount);
  }

  // The same figure stated without the R ("monthly income 45000") redacts too: the bare
  // digit string and its grouped spelling join the secret set. Short strings are skipped so
  // an ordinary small figure elsewhere in the log is never masked by coincidence.
  const barePattern = /\b(?:monthlyIncomeZar|monthly income)\b[^\dR]{0,12}([\d\s\u00a0.,]{4,})/gi;
  for (const match of text.matchAll(barePattern)) {
    const raw = match[1].replace(/[\s\u00a0.,]+$/, "").trim();
    const wholePart = raw.replace(/[.,]\d{1,2}$/, "");
    const digits = wholePart.replace(/\D/g, "");
    if (digits.length < 4) continue;
    const amount = Number(digits);
    if (!Number.isFinite(amount) || amount <= 0) continue;
    values.add(raw);
    values.add(digits);
    values.add(new Intl.NumberFormat("en-ZA", { maximumFractionDigits: 0 }).format(amount));
    addAmount(amount);
  }

  return [...values];
}
