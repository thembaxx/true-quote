import { splitCatch } from "@/lib/catch-preview";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

function formatEffective(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day || month < 1 || month > 12) return iso;
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

function sourceHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "published rate table";
  }
}

/**
 * One real, published rate-table row for the entry screen's proof receipt.
 * Derived from the same dataset the engines price, so the specimen can never
 * drift from the source or claim a figure the tables do not carry.
 */
const SPECIMEN =
  MEDICAL_PLANS.find((plan) => plan.id === "bonitas-bonstart-plus") ?? MEDICAL_PLANS[0];

export const ENTRY_PROOF = {
  provider: SPECIMEN.scheme,
  plan: SPECIMEN.plan,
  monthlyZar: SPECIMEN.principalMonthlyZar,
  catchLead: splitCatch(SPECIMEN.finePrintCatch, 110).lead,
  effectiveLabel: formatEffective(SPECIMEN.effectiveFrom),
  sourceHost: sourceHost(SPECIMEN.sourceUrl),
  sourceUrl: SPECIMEN.sourceUrl,
} as const;
