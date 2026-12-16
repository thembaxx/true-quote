import type { InlineOffer } from "./inline-result";
import type { Source } from "./decision-report";
export function csvReport(pair: InlineOffer[], sources: (Source | null)[], inputs: string[]) {
  if (
    pair.length !== 2 ||
    sources.length !== pair.length ||
    sources.some((s) => !s?.current) ||
    pair.some((o) => !o.finePrintCatch || !Number.isFinite(o.monthlyZar) || o.monthlyZar < 0)
  )
    return null;
  function cell(value: string) {
    const clean = value.replace(/[\r\n\t]/g, " ");
    return '"' + (/^\s*[=+@-]/.test(clean) ? "'" : "") + clean.replaceAll('"', '""') + '"';
  }
  const rows = [
    [
      "Provider",
      "Offer",
      "Restriction",
      "Monthly payment (ZAR)",
      "Source",
      "Effective date",
      "Status",
      ...(inputs.length ? ["Inputs"] : []),
    ],
    ...pair.map((o, i) => [
      o.provider,
      o.name,
      o.finePrintCatch,
      o.monthlyZar.toFixed(2),
      sources[i]!.publisher,
      sources[i]!.date,
      sources[i]!.published ? "Published" : "Indicative",
      ...(inputs.length ? [inputs.join(" · ")] : []),
    ]),
  ];
  return "\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n");
}
export function downloadText(file: string, type: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: type + ";charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = file;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export function reminderStatus(date: unknown, now: Date) {
  if (
    typeof date !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date
  )
    return "";
  const days =
    (Date.parse(date) - Date.parse(new Date(now.getTime() + 7200000).toISOString().slice(0, 10))) /
    86400000;
  return days < 0
    ? "Review overdue"
    : days === 0
      ? "Review today"
      : days <= 30
        ? "Review within 30 days"
        : "Planned review";
}
