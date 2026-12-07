import { ArrowSquareOut, SealCheck } from "@phosphor-icons/react";
import { MEDICAL_PLANS, rateCardIsCurrent, type MedicalPlan } from "@/lib/data/medical-schemes";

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
];

/** "2026-04-01" -> "1 Apr 2026", without a locale that could differ by runtime. */
export function formatEffectiveDate(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day || month < 1 || month > 12) return iso;
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

/** The dated rate card behind a medical product, or null for another category. */
export function medicalRateCard(productId: string): MedicalPlan | null {
  return MEDICAL_PLANS.find((plan) => plan.id === productId) ?? null;
}

/**
 * Where a medical figure comes from: the scheme, the effective date and the
 * document the row was read from, with a link to the scheme's own rate table.
 * Renders nothing for insurance or credit, whose sources are shown elsewhere.
 */
export function RateCardNote({
  productId,
  className = "",
}: {
  productId: string;
  className?: string;
}) {
  const plan = medicalRateCard(productId);
  if (!plan) return null;
  const current = rateCardIsCurrent(plan);

  return (
    <div
      className={`flex items-start gap-2 text-caption leading-relaxed text-ink-muted ${className}`}
    >
      <SealCheck
        aria-hidden
        className={`mt-0.5 size-3.5 shrink-0 ${current ? "text-verify" : "text-warn"}`}
        weight="fill"
      />
      <div className="min-w-0">
        <p>
          <span className="font-medium text-ink">{plan.scheme}</span> rate card · effective{" "}
          <span className="tabular-nums">{formatEffectiveDate(plan.effectiveFrom)}</span>
          {current ? "" : " · this card may be out of date"}
        </p>
        <p className="text-ink-subtle">{plan.rateCardVersion}</p>
        <a
          href={plan.sourceUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-1 inline-flex min-h-11 items-center gap-1 font-medium text-accent underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Open the scheme&apos;s rate table
          <ArrowSquareOut aria-hidden className="size-3.5" />
        </a>
      </div>
    </div>
  );
}
