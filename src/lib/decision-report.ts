import type { InlineOffer } from "./inline-result";
import { formatZar, toCents, toZar } from "./engine/money";
import { productLabel } from "./categories";
import { OFFER_NUMERIC_ATTRIBUTES } from "./verify/fields";
import { providerQuestionsFor } from "./provider-questions";
export type Source = { publisher: string; date: string; published: boolean; current: boolean };
export const chargesFor = (pair: InlineOffer[]) =>
  OFFER_NUMERIC_ATTRIBUTES.filter(
    ({ key }) =>
      key !== "impactZar" &&
      key.endsWith("Zar") &&
      pair.every((o) => typeof o.attributes?.[key] === "number"),
  );
export function compareDecision(pair: InlineOffer[], field: string) {
  const [a, b] = pair;
  if (
    !a ||
    !b ||
    pair.length !== 2 ||
    pair.some(
      (o) =>
        !o.provider?.trim() ||
        !o.name?.trim() ||
        !o.finePrintCatch?.trim() ||
        !Number.isFinite(o.monthlyZar) ||
        o.monthlyZar < 0,
    ) ||
    a.productId === b.productId ||
    a.category !== b.category ||
    productLabel(a.category, a.productId) !== productLabel(b.category, b.productId)
  )
    return null;
  const charge = chargesFor(pair).find((c) => c.key === field);
  if (!charge && field !== "monthlyZar" && field !== "catch") return null;
  if (field === "catch")
    return {
      label: "Restrictions",
      values: [],
      difference: "Check both restrictions before choosing.",
    };
  const values = pair.map((o) => (charge ? o.attributes![field]! : o.monthlyZar));
  if (!values.every((v) => Number.isFinite(v) && v >= 0)) return null;
  const delta = toCents(values[0]) - toCents(values[1]);
  const label = charge?.label ?? "Monthly cost";
  const low = delta > 0 ? b : a;
  return {
    label,
    values,
    difference:
      delta === 0
        ? label + " is the same."
        : low.provider +
          " · " +
          low.name +
          " is " +
          formatZar(toZar(Math.abs(delta))) +
          " lower for " +
          label.toLowerCase() +
          ".",
  };
}
// Allowlisted projection. No transcript, note, room or imported baseline enters this function.
export function reportLines(
  pair: InlineOffer[],
  field: string,
  sources: (Source | null)[],
  assumptions: string[],
) {
  const result = compareDecision(pair, field);
  if (
    !result ||
    sources.length !== 2 ||
    sources.some((s) => !s?.current || !s.date?.trim() || !s.publisher?.trim())
  )
    return null;
  return [
    "QuoteDesk · " + productLabel(pair[0].category, pair[0].productId),
    "Two selected offers only. Indicative figures. Confirm terms with each provider.",
    "Compared on · " + result.label,
    ...pair.flatMap((o, i) => [
      "",
      o.provider + " · " + o.name,
      "What to watch for · " + o.finePrintCatch,
      ...(result.values.length && field !== "monthlyZar"
        ? [result.label + " · " + formatZar(result.values[i])]
        : []),
      formatZar(o.monthlyZar) + " a month",
      "Source · " +
        sources[i]!.publisher +
        (sources[i]!.published ? " rate card" : " indicative dataset") +
        " · effective " +
        sources[i]!.date,
      ...providerQuestionsFor(o.productId, o.category, o.finePrintCatch)
        .slice(0, 2)
        .map(({ topic, question }) => "Ask the provider · " + topic + ": " + question),
    ]),
    "",
    result.difference,
    ...(assumptions.length
      ? ["Details used · " + assumptions.join(" · ")]
      : [
          "Personal inputs omitted. Check the original assumptions before relying on these figures.",
        ]),
    "Scope · Monthly amounts alone exclude the effects of separate charges. No application or approval is implied.",
    pair[0].category === "medical"
      ? "Check hospital networks, referrals, co-payments and benefit limits."
      : pair[0].category === "credit"
        ? "Check total repayable, compulsory fees and rate changes."
        : "Check exclusions, excesses and claim conditions.",
  ];
}
export async function decisionPDF(lines: string[]) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  let y = 24;
  function footer() {
    doc
      .setFontSize(10)
      .setTextColor(60, 68, 75)
      .text("QuoteDesk   /   Comparison     " + doc.getNumberOfPages(), 18, 284);
  }
  for (const [index, line] of lines.entries()) {
    const heading = index === 0 || lines[index - 1] === "";
    const warning = line.startsWith("What to watch");
    const size = index === 0 ? 20 : heading ? 14 : 11;
    if (heading && y > 212) {
      footer();
      doc.addPage();
      y = 24;
    }
    doc.setFont("helvetica", heading ? "bold" : "normal").setFontSize(size);
    if (warning) doc.setTextColor(130, 52, 11);
    else doc.setTextColor(22, 29, 43);
    for (const part of doc.splitTextToSize(line.replace(/[\u00a0\u202f]/g, " "), 172) as string[]) {
      if (y > 269) {
        footer();
        doc.addPage();
        y = 24;
        doc.setFontSize(size).setTextColor(22, 29, 43);
      }
      doc.text(part, 18, y);
      y += size * 0.47;
    }
    y += 2;
  }
  footer();
  return doc;
}
