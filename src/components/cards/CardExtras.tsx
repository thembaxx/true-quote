"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CaretDown, WarningCircle } from "@phosphor-icons/react";
import { formatEffectiveDate, rateCardFor } from "@/components/RateCardNote";
import { CatchText } from "@/components/ui/CatchText";
import { Pill } from "@/components/ui/Pill";
import { TIER_LABEL } from "@/lib/compare-attributes";
import { splitCatch } from "@/lib/catch-preview";
import { formatZar } from "@/lib/engine/money";
import { duration, ease } from "@/lib/motion";
import { CatchPulseBadge, useAppReducedMotion } from "@/components/motion/primitives";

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
      {published ? "Rate card" : "Indicative rates, not a live quote from this provider"} ·{" "}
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
    <dl className="mt-2.5 grid divide-y divide-line/60 border-t border-line/80">
      {rows.map((row) =>
        row.stack ? (
          <div key={row.label} className="flex flex-col gap-0.5 py-1.5 last:pb-0">
            <dt className="min-w-0 text-caption font-medium text-ink-muted">
              <LabelWords label={row.label} />
            </dt>
            <dd className="min-w-0 text-pretty text-footnote text-ink">{row.value}</dd>
          </div>
        ) : (
          <div
            key={row.label}
            className="grid grid-cols-[minmax(0,1fr)_minmax(0,auto)] items-baseline gap-x-3 py-1.5 last:pb-0"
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

/**
 * The catch, leading its card: on phones the whole sentences that fit a
 * budget, cut at a sentence boundary, with the rest behind Read full catch;
 * whole at every wider width (globals.css owns which part hides). Expansion
 * bridges the height change instead of teleporting it: the wrapper's
 * measured height animates over the short duration on ease.out while the
 * text reflows underneath. (The medium duration's tail spilled past the
 * 500ms post-input window and registered as layout shift; 200ms keeps the
 * bridge and lands inside it.) Reduced motion snaps, as elsewhere.
 */
export function CatchBlock({
  text,
  provider,
  name,
  variant = "card",
  full = false,
}: {
  text: string;
  provider: string;
  name: string;
  full?: boolean;
  /** `card` is the boxed callout on an offer card; `inline` is the plain
   *  block inside the short-answer panel, which is not a card. */
  variant?: "card" | "inline";
}) {
  const [catchExpanded, setCatchExpanded] = useState(false);
  const catchId = useId();
  const reduce = useAppReducedMotion();
  const wrapRef = useRef<HTMLDivElement>(null);
  const animRef = useRef<Animation | null>(null);
  useEffect(
    () => () => {
      animRef.current?.cancel();
    },
    [],
  );
  // A row without a published catch still states the gap in the catch's own
  // slot, so the fine print never becomes a silent box beside a figure.
  const published = (text ?? "").trim();
  const conditions = published || "Conditions unavailable. Check with the provider.";
  const { lead, rest } = full ? { lead: conditions, rest: "" } : splitCatch(conditions);
  /** The expand control earns its place only when a sentence falls behind the cut. */
  const catchClamps = rest.length > 0;

  const toggleCatch = (event: React.MouseEvent) => {
    const wrap = wrapRef.current;
    const next = !catchExpanded;
    if (!wrap || reduce || event.detail === 0 || !wrap.animate) {
      setCatchExpanded(next);
      return;
    }
    const from = wrap.getBoundingClientRect().height;
    animRef.current?.cancel();
    setCatchExpanded(next);
    requestAnimationFrame(() => {
      if (!wrap.isConnected) return;
      wrap.style.height = "";
      const to = wrap.getBoundingClientRect().height;
      wrap.style.height = `${from}px`;
      // The catch must stay readable mid-expand, so the height genuinely animates;
      // the inner content never scrolls or moves horizontally.
      // react-doctor-disable-next-line react-doctor/no-layout-property-animation
      const anim = wrap.animate([{ height: `${from}px` }, { height: `${to}px` }], {
        duration: duration.short * 1000,
        easing: `cubic-bezier(${ease.out.join(", ")})`,
      });
      animRef.current = anim;
      anim.onfinish = () => {
        if (animRef.current === anim) wrap.style.height = "";
      };
    });
  };

  // The inline result keeps the first complete condition visible on a phone.
  if (variant === "inline") {
    return (
      <div ref={wrapRef} data-catch-block className="text-left">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-footnote font-semibold leading-snug text-catch">
            <WarningCircle aria-hidden className="size-3.5 shrink-0" weight="fill" />
            The catch
          </p>
          {catchClamps && (
            <button
              type="button"
              aria-expanded={catchExpanded}
              aria-controls={catchId}
              className="-my-2.5 text-left inline-flex min-h-11 items-center gap-1 text-footnote font-medium text-accent sm:hidden"
              onClick={toggleCatch}
            >
              {catchExpanded ? (
                "Show less"
              ) : (
                <>
                  <span className="max-[379px]:sr-only">See all conditions</span>
                  <span aria-hidden className="min-[380px]:hidden">
                    Conditions
                  </span>
                </>
              )}
              <CaretDown aria-hidden className="shrink-0" />
            </button>
          )}
        </div>
        <p
          className={`mt-1 max-w-wide text-pretty text-ink ${full ? "text-body" : "text-callout"}`}
        >
          <CatchText text={lead} />
          {catchClamps && (
            <span id={catchId} className={catchExpanded ? "" : "hidden sm:inline"}>
              {" "}
              <CatchText text={rest} />
            </span>
          )}
        </p>
      </div>
    );
  }

  return (
    <CatchPulseBadge pulseKey={text} data-card-catch="">
      <div
        className="quote-conditions mb-3 rounded-input bg-catch-soft/60 px-3 py-2.5"
        data-catch-expanded={catchExpanded ? "true" : "false"}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-footnote font-semibold leading-snug text-catch">
            <WarningCircle aria-hidden className="size-3.5 shrink-0" weight="fill" />
            The catch
          </p>
          {catchClamps && (
            <button
              type="button"
              onClick={toggleCatch}
              aria-expanded={catchExpanded}
              aria-controls={catchId}
              aria-label={
                catchExpanded
                  ? `Show less of the catch for ${provider} ${name}`
                  : `Read full catch for ${provider} ${name}`
              }
              className="card-sheet-open -my-2.5 text-left min-h-11 items-center gap-1 rounded-control text-footnote font-medium text-accent transition-[color] duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              {catchExpanded ? (
                "Show less"
              ) : (
                <span>
                  Read<span className="max-[379px]:hidden"> full catch</span>
                </span>
              )}
              <CaretDown aria-hidden className="size-4 shrink-0" />
            </button>
          )}
        </div>
        <div ref={wrapRef} className="relative overflow-hidden">
          <p id={catchId} data-catch className="mt-1 text-pretty text-callout text-ink">
            <CatchText text={lead} />
            {catchClamps && (
              <span data-catch-rest>
                {" "}
                <CatchText text={rest} />
              </span>
            )}
          </p>
        </div>
      </div>
    </CatchPulseBadge>
  );
}
