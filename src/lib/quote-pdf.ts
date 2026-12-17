import type { jsPDF } from "jspdf";
import type { LockedQuote } from "@/components/quote-context";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import { INSURANCE_PLANS } from "@/lib/data/insurance-plans";
import { CREDIT_OFFERS } from "@/lib/data/credit-offers";
import { providerInitials, providerTileColors } from "@/lib/provider-brand";
import { CONTACT_EMAIL, CONTACT_PHONE } from "@/lib/contact";
import { providerQuestionsFor } from "@/lib/provider-questions";

export interface QuoteScheduleBound {
  reference: string;
  at: string;
}

export interface QuoteScheduleData {
  quote: LockedQuote;
  bound?: QuoteScheduleBound | null;
}

type Rgb = [number, number, number];

const INK: Rgb = [22, 21, 15];
const MUTED: Rgb = [95, 90, 79];
const SUBTLE: Rgb = [114, 108, 94];
const LINE: Rgb = [229, 222, 209];
const WARN: Rgb = [163, 80, 31];
const WARN_SOFT: Rgb = [251, 239, 228];
const VERIFY: Rgb = [10, 107, 79];

const M = 16;
const W = 178;
const RIGHT = 210 - M;

const CATEGORY: Record<LockedQuote["category"], string> = {
  medical: "Medical aid",
  insurance: "Short-term and life insurance",
  credit: "Personal credit",
};

const CATEGORY_TERMS: Record<LockedQuote["category"], string> = {
  medical: "Final terms are subject to the scheme's rules, waiting periods and underwriting.",
  insurance: "Final terms are subject to the insurer's risk assessment, excess and exclusions.",
  credit:
    "Final terms are subject to an NCA affordability assessment and the lender's credit approval.",
};

const CATEGORY_NOUN: Record<LockedQuote["category"], string> = {
  medical: "medical scheme",
  insurance: "insurance",
  credit: "personal loan",
};

const SOURCE: Record<LockedQuote["category"], string> = {
  medical: "medical scheme rate table",
  insurance: "short-term and life rate table",
  credit: "personal loan rate table",
};

const INPUT_LABELS: Record<string, string> = {
  children: "Children",
  adults: "Adults",
  maxMonthlyBudgetZar: "Monthly budget",
  monthlyBudgetZar: "Monthly budget",
  product: "Product",
  sumInsuredZar: "Sum insured",
  ageYears: "Policyholder age",
  principalZar: "Loan amount",
  termMonths: "Term",
};

const PRODUCT_LABELS: Record<string, string> = {
  car: "Car",
  building: "Building",
  contents: "Contents",
  life: "Life",
};

/** Rand with cents and a space as the thousands separator: R2 730.00. */
function money(value: number): string {
  const fixed = Math.abs(value).toFixed(2);
  const [whole, cents] = fixed.split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${value < 0 ? "-" : ""}R${grouped}.${cents}`;
}

function scheduleDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-ZA", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function detailsFor(quote: LockedQuote): { source: string; catchLine?: string } {
  let catchLine = quote.finePrintCatch;

  if (!catchLine) {
    if (quote.category === "medical") {
      catchLine = MEDICAL_PLANS.find((plan) => plan.id === quote.productId)?.finePrintCatch;
    } else if (quote.category === "insurance") {
      catchLine = INSURANCE_PLANS.find((plan) => plan.id === quote.productId)?.finePrintCatch;
    } else {
      catchLine = CREDIT_OFFERS.find((offer) => offer.id === quote.productId)?.finePrintCatch;
    }
  }

  return { source: SOURCE[quote.category], catchLine };
}

function inputRows(quote: LockedQuote): { label: string; value: string }[] {
  if (!quote.inputs) return [];
  const rows: { label: string; value: string }[] = [];

  for (const [key, raw] of Object.entries(quote.inputs)) {
    if (raw === null || raw === undefined) continue;
    const label = INPUT_LABELS[key];
    if (!label) continue;

    let value: string;
    if (typeof raw === "number") {
      if (key.endsWith("Zar")) value = money(raw);
      else if (key === "termMonths") value = `${raw} months`;
      else value = String(raw);
    } else if (typeof raw === "string") {
      value = PRODUCT_LABELS[raw] ?? raw;
    } else if (typeof raw === "boolean") {
      value = raw ? "Yes" : "No";
    } else {
      continue;
    }

    rows.push({ label, value });
  }

  return rows.slice(0, 6);
}

function eyebrow(doc: jsPDF, value: string, y: number) {
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...MUTED);
  doc.text(value.toUpperCase(), M, y, { charSpace: 0.45 });
}

function rule(doc: jsPDF, y: number, width = 0.25, color: Rgb = LINE) {
  doc.setDrawColor(...color);
  doc.setLineWidth(width);
  doc.line(M, y, RIGHT, y);
}

function keyValue(doc: jsPDF, y: number, label: string, value: string): number {
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...MUTED);
  doc.text(label, M, y);

  doc.setFont("courier", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...INK);
  doc.text(value, RIGHT, y, { align: "right" });

  rule(doc, y + 2, 0.15);
  return y + 6.6;
}

function drawSchedule(doc: jsPDF, { quote, bound }: QuoteScheduleData) {
  const details = detailsFor(quote);
  const dateText = bound ? scheduleDate(bound.at) : scheduleDate(new Date().toISOString());

  // Header
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...INK);
  doc.text("TRUE QUOTE", M, 18, { charSpace: 0.5 });

  doc.setFont("courier", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...MUTED);
  doc.text("QUOTE SCHEDULE", RIGHT, 18, { align: "right", charSpace: 0.3 });
  rule(doc, 21.5, 0.3);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(19);
  doc.setTextColor(...INK);
  doc.text("Indicative quote schedule", M, 32);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...MUTED);
  doc.text(`Prepared ${dateText} \u00b7 ${CATEGORY[quote.category]}`, M, 38.5);

  doc.setDrawColor(...WARN);
  doc.setLineWidth(0.3);
  doc.roundedRect(RIGHT - 48, 23.5, 48, 7, 1.5, 1.5, "S");
  doc.setFont("courier", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...WARN);
  doc.text("INDICATIVE \u00b7 SCHEME RATES", RIGHT - 24, 28.1, {
    align: "center",
    charSpace: 0.15,
  });

  // Quote identity
  let y = 51;
  eyebrow(doc, "The quote", y);
  y += 7.5;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text(CATEGORY[quote.category].toUpperCase(), M, y, { charSpace: 0.3 });
  y += 7;

  // Provider tile beside the plan name: the same solid tile the desk
  // draws (brand colour and initials from lib/provider-brand), so the
  // schedule carries the provider's mark without any logo file.
  const tile = providerTileColors(quote.provider);
  const tileSize = 12;
  const textX = M + tileSize + 4;
  doc.setFillColor(...tile.bg);
  doc.roundedRect(M, y - 5.8, tileSize, tileSize, 2.2, 2.2, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...tile.fg);
  doc.text(providerInitials(quote.provider), M + tileSize / 2, y + 1.9, {
    align: "center",
  });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(...INK);
  const nameLines = doc.splitTextToSize(quote.name, W - (textX - M)) as string[];
  doc.text(nameLines, textX, y);
  y += nameLines.length * 6.2;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(...MUTED);
  doc.text(quote.provider, textX, y);
  y += 9;

  // Figures
  eyebrow(doc, "The figures", y);
  y += 5;

  doc.setFont("courier", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...SUBTLE);
  doc.text("ITEM", M, y);
  doc.text("AMOUNT", RIGHT, y, { align: "right" });
  y += 2;
  rule(doc, y, 0.3);
  y += 5.5;

  const amountRow = (label: string, value: number, note?: string) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...MUTED);
    doc.text(label, M, y);

    doc.setFont("courier", "bold");
    doc.setFontSize(10);
    doc.setTextColor(...INK);
    doc.text(money(value), RIGHT, y, { align: "right" });

    if (note) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(...SUBTLE);
      doc.text(note, M, y + 3.5);
    }

    y += note ? 9 : 6.2;
    rule(doc, y - 1.8, 0.15);
  };

  const annualZar = quote.monthlyZar * 12;
  const hasRisk = quote.riskZar !== undefined && Boolean(quote.riskLabel);
  const principal =
    typeof quote.inputs?.principalZar === "number" ? quote.inputs.principalZar : null;

  amountRow("Monthly amount", quote.monthlyZar);

  if (quote.category === "credit") {
    amountRow("12 monthly instalments", annualZar, "Not the total cost of credit.");
  } else if (quote.category === "medical") {
    amountRow(
      "Annual premium, 12 months",
      annualZar,
      hasRisk
        ? "Twelve times the monthly amount."
        : "Premiums only. Expected out-of-pocket care is priced separately.",
    );
  } else {
    amountRow(
      "Annual premium, 12 months",
      annualZar,
      hasRisk
        ? "Twelve times the monthly amount."
        : "Premiums only. Excess and exclusions are separate.",
    );
  }

  if (quote.riskZar !== undefined && quote.riskLabel) {
    amountRow(quote.riskLabel, quote.riskZar);
  }

  if (quote.category === "medical" && quote.riskZar !== undefined) {
    amountRow("Annual cost of care", annualZar + quote.riskZar);
  }

  if (quote.category === "credit" && principal !== null && quote.riskZar !== undefined) {
    amountRow("Total repayable", principal + quote.riskZar);
  }

  // Material terms
  y += 4;
  if (details.catchLine) {
    eyebrow(doc, "Material terms", y);
    y += 4;

    const lines = doc.splitTextToSize(details.catchLine, W - 8) as string[];
    const height = lines.length * 4.2 + 8;

    doc.setFillColor(...WARN_SOFT);
    doc.roundedRect(M, y, W, height, 1.5, 1.5, "F");
    doc.setFillColor(...WARN);
    doc.rect(M, y, 1.2, height, "F");

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...INK);
    lines.forEach((line, index) => {
      doc.text(line, M + 4, y + 5 + index * 4.2);
    });

    y += height + 7;
  }

  // Basis and checks
  eyebrow(doc, "Basis and checks", y);
  y += 5;

  // This schedule is generated on the person's device from the comparison
  // they saw. It carries no server signature and no decision token: the
  // server-side decision id is a bearer credential for the confirm call
  // and does not belong in a document meant to be kept or shared.
  const rows: { label: string; value: string }[] = [
    { label: "Rate table", value: details.source },
    { label: "Source row", value: quote.productId },
    {
      label: "Status",
      value: bound
        ? "Shortlisted comparison, not a policy"
        : "Indicative comparison, not a live quote",
    },
    ...(bound
      ? [
          { label: "Shortlist reference", value: bound.reference },
          { label: "Shortlisted on", value: scheduleDate(bound.at) },
        ]
      : []),
    ...inputRows(quote),
  ];

  for (const row of rows) {
    y = keyValue(doc, y, row.label, row.value);
  }

  y += 2.5;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...VERIFY);
  doc.text(
    "Figures are copied from the comparison shown. Generated on your device, not signed.",
    M,
    y,
  );
  y += 5;

  // Provider question pack: derived from the declared gaps and the catch,
  // so a person leaves with what to confirm, never an invented answer.
  const questions = providerQuestionsFor(quote.productId, quote.category, details.catchLine);
  if (questions.length > 0) {
    if (y > 238) {
      doc.addPage();
      y = 24;
    }
    y += 4;
    eyebrow(doc, "Ask the provider", y);
    y += 5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...INK);
    for (const { topic, question } of questions) {
      const lines = doc.splitTextToSize(`${topic}: ${question}`, W - 4) as string[];
      if (y + lines.length * 4 > 270) {
        doc.addPage();
        y = 24;
        eyebrow(doc, "Ask the provider (continued)", y);
        y += 5;
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.setTextColor(...INK);
      }
      lines.forEach((line, index) => {
        doc.text(line, M + 2, y + index * 4);
      });
      y += lines.length * 4 + 1.4;
    }
  }

  // Closing note
  if (y > 250) {
    doc.addPage();
    y = 24;
  }
  y += 4;
  eyebrow(doc, "What this is", y);
  y += 4.5;

  const boundLine = bound
    ? `Shortlisted under reference ${bound.reference}. Shortlisting does not bind cover with the provider.`
    : quote.category === "credit"
      ? "It is not a credit agreement."
      : "It is not a policy or a bound quote.";
  const terms = `This schedule records an indicative ${CATEGORY_NOUN[quote.category]} comparison. ${boundLine} ${CATEGORY_TERMS[quote.category]}`;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  const noteLines = doc.splitTextToSize(terms, W) as string[];
  noteLines.forEach((line, index) => {
    doc.text(line, M, y + index * 4);
  });
  y += noteLines.length * 4;

  // Footer on every page with the true page count after any flow.
  const totalPages = doc.getNumberOfPages();
  for (let page = 1; page <= totalPages; page += 1) {
    doc.setPage(page);
    rule(doc, 282, 0.25);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...SUBTLE);
    doc.text(
      bound
        ? `QuoteDesk \u00b7 Shortlisted quote ${bound.reference}`
        : "QuoteDesk \u00b7 Indicative rates \u00b7 Not a live quote",
      M,
      287,
    );
    doc.text(`Page ${page} of ${totalPages}`, RIGHT, 287, { align: "right" });
    // The operator channel, when the build configures one: the schedule is the
    // document a person keeps, so it is where a rights request starts.
    if (CONTACT_EMAIL) {
      doc.text(
        `Questions or a POPIA request: ${CONTACT_EMAIL}${CONTACT_PHONE ? ` \u00b7 ${CONTACT_PHONE}` : ""}`,
        M,
        291.5,
      );
    }
  }
}

export function scheduleFileName(quote: LockedQuote): string {
  const safeId = quote.productId.replace(/[^a-z0-9-]/gi, "-");
  return `truequote-${quote.category}-${safeId}-${new Date().toISOString().slice(0, 10)}.pdf`;
}

/** Builds the schedule document without saving it, so the layout can be checked on its own. */
export async function buildQuoteScheduleDoc(data: QuoteScheduleData): Promise<jsPDF> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    putOnlyUsedFonts: true,
    compress: true,
  });

  drawSchedule(doc, data);
  return doc;
}

/** Builds the schedule on the device and hands it to the browser as a download. */
export async function downloadQuoteSchedule(data: QuoteScheduleData): Promise<void> {
  const doc = await buildQuoteScheduleDoc(data);
  doc.save(scheduleFileName(data.quote));
}
