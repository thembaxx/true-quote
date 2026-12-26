import type { LockedQuote } from "@/components/quote-context";
import { CREDIT_OFFERS } from "@/lib/data/credit-offers";
import { INSURANCE_PLANS } from "@/lib/data/insurance-plans";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import { formatZar } from "@/lib/engine/money";
import type { QuoteScheduleData } from "@/lib/quote-pdf";
import { providerQuestionsFor } from "@/lib/provider-questions";

const CATEGORY_TERMS: Record<LockedQuote["category"], string> = {
  medical: "Final terms are subject to the scheme's rules, waiting periods and underwriting.",
  insurance: "Final terms are subject to the insurer's risk assessment, excess and exclusions.",
  credit:
    "Final terms are subject to an NCA affordability assessment and the lender's credit approval.",
};

const SOURCE: Record<LockedQuote["category"], string> = {
  medical: "medical scheme rate table",
  insurance: "short-term and life rate table",
  credit: "personal loan rate table",
};

const WIDTH = 58;
const INNER = WIDTH - 4;

/** The material term carried from the sheet, or looked up by source row. */
function catchLineFor(quote: LockedQuote): string {
  if (quote.finePrintCatch) return quote.finePrintCatch;
  if (quote.category === "medical") {
    return MEDICAL_PLANS.find((plan) => plan.id === quote.productId)?.finePrintCatch ?? "";
  }
  if (quote.category === "insurance") {
    return INSURANCE_PLANS.find((plan) => plan.id === quote.productId)?.finePrintCatch ?? "";
  }
  return CREDIT_OFFERS.find((offer) => offer.id === quote.productId)?.finePrintCatch ?? "";
}

function shareDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-ZA", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function wrapText(text: string, width: number): string[] {
  const lines: string[] = [];
  let current = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (word.length > width) {
      if (current) lines.push(current);
      for (let index = 0; index < word.length; index += width) {
        lines.push(word.slice(index, index + width));
      }
      current = "";
      continue;
    }
    if (current && current.length + 1 + word.length > width) {
      lines.push(current);
      current = word;
    } else {
      current = current ? `${current} ${word}` : word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function frame(title: string, lines: string[]): string {
  const segment = ` [ ${title} ] `;
  const rest = WIDTH - 2 - segment.length;
  const left = Math.floor(rest / 2);
  const right = rest - left;
  return [
    `+${"-".repeat(left)}${segment}${"-".repeat(right)}+`,
    `| ${"".padEnd(INNER)} |`,
    ...lines.map((line) => `| ${line.padEnd(INNER)} |`),
    `| ${"".padEnd(INNER)} |`,
    `+${"-".repeat(WIDTH - 2)}+`,
  ].join("\n");
}

/** A highlighted charge may be a fee or penalty already included in a price.
 * Only the full term cost or yearly care gap supports a combined total. */
export function scheduleTotal(quote: LockedQuote) {
  const { category, inputs, monthlyZar, riskLabel, riskZar } = quote;
  if (riskZar === undefined) return;
  if (
    category === "medical" &&
    (riskLabel === "Expected out-of-pocket care" || riskLabel === "Expected out-of-pocket, year")
  ) {
    return { label: "Annual cost of care", amount: monthlyZar * 12 + riskZar };
  }
  if (
    category === "credit" &&
    riskLabel === "Cost of credit, over the term" &&
    typeof inputs?.principalZar === "number"
  ) {
    return { label: "Total repayable", amount: inputs.principalZar + riskZar };
  }
}

/**
 * The shareable text form of a locked quote: an mdxcn-style fence built
 * deterministically from the locked quote, on the same data path as the
 * PDF schedule. The catch leads, before any figure. It carries no
 * decision id (a bearer credential that must not travel in a document
 * meant to be kept or shared) and no intake inputs beyond the loan
 * principal the total-repayable line is derived from, exactly as the
 * schedule does. Never model-authored, so nothing here can outrun the
 * rate table behind the quote.
 */
export function buildShareText({ quote, bound }: QuoteScheduleData): string {
  const annualZar = quote.monthlyZar * 12;

  const rows: string[] = [`Monthly amount: ${formatZar(quote.monthlyZar)}`];
  if (quote.category === "credit") {
    rows.push(`12 monthly instalments: ${formatZar(annualZar)}`);
  } else {
    rows.push(`Annual premium, 12 months: ${formatZar(annualZar)}`);
  }
  if (quote.riskZar !== undefined && quote.riskLabel) {
    rows.push(`${quote.riskLabel}: ${formatZar(quote.riskZar)}`);
  }
  const total = scheduleTotal(quote);
  if (total) rows.push(`${total.label}: ${formatZar(total.amount)}`);

  const catchLine = catchLineFor(quote);
  const boundLine = bound
    ? `Shortlisted under reference ${bound.reference}. Shortlisting does not bind cover with the provider.`
    : quote.category === "credit"
      ? "It is not a credit agreement."
      : "It is not a policy or a bound quote.";
  const terms = `Indicative comparison, not a live quote. ${boundLine} ${CATEGORY_TERMS[quote.category]}`;

  const lines: string[] = [
    "THE CATCH",
    ...(catchLine
      ? wrapText(catchLine, INNER)
      : ["No material term was recorded with this quote."]),
    "",
    ...wrapText(`${quote.provider} ${quote.name}`, INNER),
    "",
    ...rows,
    "",
    `Source row: ${quote.productId}`,
    `Rate table: ${SOURCE[quote.category]}`,
  ];
  if (bound) {
    lines.push(`Shortlist reference: ${bound.reference}`, `Shortlisted on: ${shareDate(bound.at)}`);
  }
  const questions = providerQuestionsFor(quote.productId, quote.category, catchLineFor(quote));
  if (questions.length > 0) {
    lines.push("", "ASK THE PROVIDER");
    for (const { question } of questions) {
      lines.push(...wrapText(`- ${question}`, INNER));
    }
  }
  lines.push("", ...wrapText(terms, INNER));

  return frame("QUOTE SUMMARY", lines);
}

/**
 * The WhatsApp deep link for the same summary: the share text verbatim, then a
 * landing URL carrying only the source-row slug (?plan=), so a recipient opens
 * the comparison with that plan filled in. The whole message is encoded as one
 * text parameter, and no decision id travels in it, exactly as in buildShareText.
 */
export function buildWhatsAppShareUrl(data: QuoteScheduleData, origin: string): string {
  const landing = `${origin.replace(/\/+$/, "")}/app?plan=${data.quote.productId}`;
  return `https://wa.me/?text=${encodeURIComponent(`${buildShareText(data)}\n\nCompare yours: ${landing}`)}`;
}
