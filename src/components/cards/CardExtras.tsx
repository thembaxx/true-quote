"use client";

import { WarningCircle } from "@phosphor-icons/react/dist/csr/WarningCircle";
import { formatEffectiveDate, rateCardFor } from "@/components/RateCardNote";
import { CatchText } from "@/components/ui/CatchText";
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
  gpCopayZar?: number;
  specialistCopayZar?: number;
  admissionCopayZar?: number;
  dayToDayNote?: string;
  waitingPeriodNote?: string;
}

/** Labels break at spaces; a hyphenated word stays whole. */
function LabelWords({ label }: { label: string }) {
  return label.split(" ").map((word, i) => (
    <span key={i} className={word.includes("-") ? "whitespace-nowrap" : undefined}>
      {i > 0 ? " " : null}
      {word}
    </span>
  ));
}

export function AttributeRows({ attributes }: { attributes: OfferAttributes }) {
  // `stack` marks a sentence value rather than a figure: it reads under its
  // label at full width, because a long note in the figure column would
  // squeeze the label to a single character per line.
  const rows: { label: string; value: string; stack?: boolean }[] = [];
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
    rows.push({ label: "Day-to-day cover", value: attributes.dayToDayNote, stack: true });
  }
  if (attributes.waitingPeriodNote) {
    rows.push({ label: "Waiting periods", value: attributes.waitingPeriodNote, stack: true });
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
  if (attributes.minLimitZar !== undefined) {
    rows.push({ label: "Lowest limit", value: formatZar(attributes.minLimitZar) });
  }
  if (attributes.maxLimitZar !== undefined) {
    rows.push({ label: "Highest limit", value: formatZar(attributes.maxLimitZar) });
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
    <dl className="mt-3 grid gap-1">
      {rows.map((row) =>
        row.stack ? (
          <div key={row.label} className="flex flex-col gap-0.5 py-2 last:pb-0">
            <dt className="min-w-0 text-caption font-medium text-ink-muted">
              <LabelWords label={row.label} />
            </dt>
            <dd className="min-w-0 text-pretty text-footnote text-ink">{row.value}</dd>
          </div>
        ) : (
          <div
            key={row.label}
            className="grid grid-cols-[minmax(0,1fr)_minmax(0,auto)] items-baseline gap-x-3 py-2 last:pb-0"
          >
            <dt className="min-w-0 text-caption font-medium text-ink-muted">
              <LabelWords label={row.label} />
            </dt>
            <dd className="figure min-w-0 text-right text-footnote text-ink">{row.value}</dd>
          </div>
        ),
      )}
    </dl>
  );
}

/** All verified conditions stay visible before the price at every width. */
export function CatchBlock({
  text,
  variant = "card",
}: {
  text: string;
  provider: string;
  name: string;
  full?: boolean;
  variant?: "card" | "inline";
}) {
  return (
    <div
      data-card-catch=""
      data-catch-block=""
      className={
        variant === "card"
          ? "quote-conditions mb-4 rounded-card-sm bg-catch-soft px-4 py-3"
          : "text-left"
      }
    >
      <p className="flex items-center gap-2 text-body font-semibold text-catch">
        <WarningCircle aria-hidden weight="fill" className="size-5 shrink-0" /> The catch
      </p>
      <p data-catch="" className="mt-2 max-w-wide text-body text-ink">
        <CatchText
          separate
          text={
            text?.trim() ||
            "Conditions are not listed here. Check the full terms with the provider before deciding."
          }
        />
      </p>
    </div>
  );
}
