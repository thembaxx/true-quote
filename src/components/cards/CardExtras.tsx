"use client";

import { formatEffectiveDate, rateCardFor } from "@/components/RateCardNote";
import { Pill } from "@/components/ui/Pill";
import { TIER_LABEL } from "@/lib/compare-attributes";
import { formatZar } from "@/lib/engine/money";

/**
 * Shared extras for the priced offer cards: budget flag, structured
 * attributes and provenance. Everything here is either a prop the verifier
 * checked against the rate row, or a lookup by product id, so none of it can
 * drift from the table that priced the card.
 */

export function WithinBudgetPill({ withinBudget }: { withinBudget?: boolean }) {
  if (withinBudget === undefined) return null;
  return (
    <Pill tone={withinBudget ? "verify" : "catch"} dot>
      {withinBudget ? "Within budget" : "Over budget"}
    </Pill>
  );
}

export function ProvenanceLine({ productId }: { productId: string }) {
  const source = rateCardFor(productId);
  if (!source) return null;
  const { meta, published } = source;
  return (
    <p className="text-callout leading-relaxed text-ink-subtle max-sm:text-footnote">
      {published ? "Rate card" : "Indicative rates — not a live quote from this provider"} ·{" "}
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
    <p className="text-callout leading-relaxed text-ink-muted max-sm:text-footnote">
      Scheme pays: <span className="tabular-nums">{parts.join(" · ")}</span>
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
  gpCopayZar?: number;
  specialistCopayZar?: number;
  admissionCopayZar?: number;
  dayToDayNote?: string;
  waitingPeriodNote?: string;
}

export function AttributeRows({ attributes }: { attributes: OfferAttributes }) {
  const rows: { label: string; value: string }[] = [];
  if (attributes.tier) {
    rows.push({ label: "Plan tier", value: TIER_LABEL[attributes.tier] ?? attributes.tier });
  }
  if (attributes.lateJoinerPenaltyZar !== undefined && attributes.lateJoinerPenaltyZar > 0) {
    rows.push({
      label: "Late-joiner penalty a month",
      value: formatZar(attributes.lateJoinerPenaltyZar),
    });
  }
  if (attributes.gpCopayZar !== undefined) {
    rows.push({ label: "GP co-payment", value: formatZar(attributes.gpCopayZar) });
  }
  if (attributes.specialistCopayZar !== undefined) {
    rows.push({ label: "Specialist co-payment", value: formatZar(attributes.specialistCopayZar) });
  }
  if (attributes.admissionCopayZar !== undefined) {
    rows.push({
      label: "Hospital admission co-payment",
      value: formatZar(attributes.admissionCopayZar),
    });
  }
  if (attributes.dayToDayNote) {
    rows.push({ label: "Day-to-day cover", value: attributes.dayToDayNote });
  }
  if (attributes.waitingPeriodNote) {
    rows.push({ label: "Waiting periods", value: attributes.waitingPeriodNote });
  }
  if (attributes.excessZar !== undefined) {
    rows.push({ label: "Excess per claim", value: formatZar(attributes.excessZar) });
  }
  if (attributes.annualPremiumZar !== undefined) {
    rows.push({ label: "Annual premium", value: formatZar(attributes.annualPremiumZar) });
  }
  if (attributes.annualZar !== undefined) {
    rows.push({ label: "Over a year", value: formatZar(attributes.annualZar) });
  }
  if (attributes.annualRatePct !== undefined) {
    rows.push({ label: "Interest rate a year", value: `${attributes.annualRatePct}%` });
  }
  if (attributes.monthlyInstalmentZar !== undefined) {
    rows.push({
      label: "Instalment before fees",
      value: formatZar(attributes.monthlyInstalmentZar),
    });
  }
  if (attributes.monthlyServiceFeeZar !== undefined) {
    rows.push({ label: "Service fee a month", value: formatZar(attributes.monthlyServiceFeeZar) });
  }
  if (attributes.monthlyCreditLifeZar !== undefined) {
    rows.push({ label: "Credit life a month", value: formatZar(attributes.monthlyCreditLifeZar) });
  }
  if (attributes.initiationFeeZar !== undefined) {
    rows.push({ label: "Initiation fee once-off", value: formatZar(attributes.initiationFeeZar) });
  }
  if (attributes.monthlyFeeZar !== undefined && attributes.monthlyFeeZar > 0) {
    rows.push({ label: "Account fee a month", value: formatZar(attributes.monthlyFeeZar) });
  }
  if (attributes.monthsToSettle !== undefined) {
    rows.push({ label: "Months to settle", value: `${attributes.monthsToSettle}` });
  }
  if (attributes.totalCostZar !== undefined) {
    rows.push({ label: "Cost of credit", value: formatZar(attributes.totalCostZar) });
  }
  if (attributes.totalRepayableZar !== undefined) {
    rows.push({ label: "Total repayable", value: formatZar(attributes.totalRepayableZar) });
  }
  if (rows.length === 0) return null;
  return (
    <dl className="mt-3 flex flex-col divide-y divide-line/70 border-t border-line/70 pt-1">
      {rows.map((row) => (
        <div key={row.label} className="flex items-baseline justify-between gap-4 py-1.5">
          <dt className="text-caption text-ink-muted max-sm:text-micro">{row.label}</dt>
          <dd className="figure text-right text-footnote text-ink max-sm:text-caption">
            {row.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
