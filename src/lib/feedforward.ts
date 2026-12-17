import { formatZar } from "@/lib/engine/money";
import { parseIntent } from "@/lib/intent";
import { PRODUCTS } from "@/lib/products";

/**
 * The feedforward preview: what the draft in the composer will actually run,
 * before it is sent.
 *
 * The preview is derived from parseIntent, the same fail-closed parser the
 * fast path uses on submit, so a preview can only exist when a deterministic
 * run exists: every chip restates a value the parser read from the person's
 * own words, never a figure they did not type. Ambiguous text, two unroled
 * amounts, a counterfactual or anything the model must answer returns null,
 * and the composer simply shows no preview. Fail-closed by construction.
 *
 * Age and income stay out, mirroring AssumptionBar: age is derived and
 * already prices the cover, and a budget can leak income.
 */

export interface PreviewChip {
  key: string;
  label: string;
  /** The underlying value, when it is a number a draft field could edit. */
  amount?: number;
}

export interface DraftPreview {
  /** The product label the parser resolved, e.g. "Personal loan". */
  product: string;
  /** Stable display order: household, then cover, then borrowing, then cost. */
  chips: PreviewChip[];
}

/** Longer drafts are not previewed: the composer is a sentence, not a brief. */
const PREVIEW_MAX_LENGTH = 1500;

function whole(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : null;
}

function positiveMoney(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
}

/**
 * Preview the run a draft text will trigger, or null when the draft will go
 * to the model (or carries nothing deterministic to preview).
 */
export function draftPreview(text: string): DraftPreview | null {
  if (!text.trim() || text.length > PREVIEW_MAX_LENGTH) return null;
  const intent = parseIntent([text]);
  if (!intent) return null;

  const product =
    PRODUCTS.find((row) => row.tool === intent.tool)?.label ??
    (intent.tool === "planHousehold" ? "Household plan" : intent.tool);

  const chips: PreviewChip[] = [];
  const add = (key: string, label: string, amount?: number) =>
    chips.push(amount === undefined ? { key, label } : { key, label, amount });

  const adults = whole(intent.args.adults);
  if (adults !== null && adults >= 1)
    add("adults", `${adults} adult${adults === 1 ? "" : "s"}`, adults);

  const children = whole(intent.args.children);
  if (children !== null) {
    add(
      "children",
      children === 0 ? "no children" : `${children} ${children === 1 ? "child" : "children"}`,
      children,
    );
  }

  const sumInsured = positiveMoney(intent.args.sumInsuredZar);
  if (sumInsured !== null) add("sumInsuredZar", `${formatZar(sumInsured)} cover`, sumInsured);

  const principal = positiveMoney(intent.args.principalZar);
  if (principal !== null) add("principalZar", `${formatZar(principal)} loan`, principal);

  const term = whole(intent.args.termMonths);
  if (term !== null && term > 0) add("termMonths", `${term}-month term`, term);

  const balance = positiveMoney(intent.args.balanceZar);
  if (balance !== null) add("balanceZar", `${formatZar(balance)} balance`, balance);

  const limit = positiveMoney(intent.args.desiredLimitZar);
  if (limit !== null) add("desiredLimitZar", `${formatZar(limit)} limit`, limit);

  const budget = positiveMoney(intent.args.maxMonthlyBudgetZar);
  if (budget !== null) add("maxMonthlyBudgetZar", `${formatZar(budget)} a month`, budget);

  const payment = positiveMoney(intent.args.monthlyPaymentZar);
  if (payment !== null) add("monthlyPaymentZar", `${formatZar(payment)} payment`, payment);

  return { product, chips };
}
