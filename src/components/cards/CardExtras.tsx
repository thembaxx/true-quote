"use client";
import { formatEffectiveDate, rateCardFor } from "@/components/RateCardNote";
import { Pill } from "@/components/ui/Pill";
export function WithinBudgetPill({ withinBudget }: { withinBudget?: boolean }) {
  if (withinBudget !== false) return null;
  return <Pill tone="catch">Over budget</Pill>;
}
export function ProvenanceLine({
  productId,
  className = "",
}: {
  productId: string;
  className?: string;
}) {
  const source = rateCardFor(productId);
  if (!source) return null;
  const { meta, published } = source;
  return (
    <p data-card-provenance className={`text-caption text-ink-subtle ${className}`}>
      {published ? "Rate card" : "Indicative rates, not a live quote from this provider"},{" "}
      {published ? "effective" : "revalidated"}{" "}
      <span className="tabular-nums">{formatEffectiveDate(meta.effectiveFrom)}</span>
    </p>
  );
}
export interface CoverShares {
  gpCoverPct?: number;
  specialistCoverPct?: number;
  dayClinicCoverPct?: number;
  admissionCoverPct?: number;
  chronicMedsCoverPct?: number;
}
export function CoverLine({ cover }: { cover: CoverShares }) {
  const parts: string[] = [];
  if (cover.gpCoverPct !== undefined) parts.push(`GP ${cover.gpCoverPct}%`);
  if (cover.specialistCoverPct !== undefined) parts.push(`Specialist ${cover.specialistCoverPct}%`);
  if (cover.dayClinicCoverPct !== undefined) parts.push(`Day clinic ${cover.dayClinicCoverPct}%`);
  if (cover.admissionCoverPct !== undefined) parts.push(`Hospital ${cover.admissionCoverPct}%`);
  if (cover.chronicMedsCoverPct !== undefined)
    parts.push(`Chronic meds ${cover.chronicMedsCoverPct}%`);
  if (parts.length === 0) return null;
  return (
    <p className="text-footnote text-ink-muted">
      Scheme pays: <span className="tabular-nums">{parts.join(", ")}</span>
    </p>
  );
}
export interface OfferAttributes {
  tier?: string;
  excessZar?: number;
  annualPremiumZar?: number;
  annualZar?: number;
  totalCostZar?: number;
  annualRatePct?: number;
  monthlyInstalmentZar?: number;
  monthlyServiceFeeZar?: number;
  monthlyCreditLifeZar?: number;
  initiationFeeZar?: number;
  lateJoinerPenaltyZar?: number;
  lateJoinerPenaltyPct?: number;
  totalRepayableZar?: number;
  monthsToSettle?: number;
  monthlyFeeZar?: number;
  minLimitZar?: number;
  maxLimitZar?: number;
  desiredLimitZar?: number;
  gpCopayZar?: number;
  specialistCopayZar?: number;
  admissionCopayZar?: number;
  dayToDayNote?: string;
  waitingPeriodNote?: string;
  gpCoverPct?: number;
  specialistCoverPct?: number;
  dayClinicCoverPct?: number;
  admissionCoverPct?: number;
  chronicMedsCoverPct?: number;
}
/** Structured attribute rows rendered as a two-column definition list. */
export function AttributeRows({
  attributes,
  className = "",
}: {
  attributes: Record<string, string>;
  className?: string;
}) {
  return (
    <dl className={`grid grid-cols-2 gap-2 text-caption text-ink-subtle ${className}`}>
      {Object.entries(attributes).map(([key, value], index) => (
        <div key={index} className="flex flex-col">
          <dt className="font-medium text-ink-subtle">{key}</dt>
          <dd className="mt-0.5 tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
/** A single catch block displayed at the card's footer. */
export function CatchBlock({ catchText }: { catchText: string }) {
  return <p className="text-callout text-catch my-2">{catchText}</p>;
}
/** A provenance line showing whether rates are live or indicative. */
export function ProvenanceLinePublished({
  productId,
  className = "",
}: {
  productId: string;
  className?: string;
}) {
  const source = rateCardFor(productId);
  if (!source) return null;
  const { meta, published } = source;
  if (!published) return null;
  return (
    <p data-card-provenance className={`text-caption text-ink-subtle ${className}`}>
      Rate card effective{" "}
      <span className="tabular-nums">{formatEffectiveDate(meta.effectiveFrom)}</span>
    </p>
  );
}
