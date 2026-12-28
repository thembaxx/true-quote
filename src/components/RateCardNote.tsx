"use client";

import type { InlineOffer } from "@/lib/inline-result";
import { formatZar } from "@/lib/engine/money";
import { ArrowSquareOut } from "@phosphor-icons/react/dist/csr/ArrowSquareOut";
import { CaretDown } from "@phosphor-icons/react/dist/csr/CaretDown";
import { SealCheck } from "@phosphor-icons/react/dist/csr/SealCheck";
import { MEDICAL_PLANS, type MedicalPlan } from "@/lib/data/medical-schemes";
import { INSURANCE_PLANS } from "@/lib/data/insurance-plans";
import { CREDIT_OFFERS } from "@/lib/data/credit-offers";
import { CREDIT_CARD_OFFERS } from "@/lib/data/credit-cards";
import { HOME_LOAN_OFFERS } from "@/lib/data/home-loans";
import { ProviderTile } from "@/components/ui/ProviderMark";
import {
  indicativeDatasetIsCurrent,
  isPublishedRateCard,
  publishedRateCardIsCurrent,
  rateCardFreshness,
  type RateCardMeta,
} from "@/lib/data/rate-card";
import type { SavedCheckCategory } from "@/lib/saved-checks";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-04-01" -> "1 Apr 2026", without a locale that could differ by runtime. */
export function formatEffectiveDate(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day || month < 1 || month > 12) return iso;
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

import { rateCardFor } from "@/lib/rate-history";
import { rateRowFacts } from "@/lib/rate-facts";
export { rateCardFor, type RateCardSource } from "@/lib/rate-history";

/** Kept for callers that only ever priced medical aid. */
export function medicalRateCard(productId: string): MedicalPlan | null {
  return MEDICAL_PLANS.find((plan) => plan.id === productId) ?? null;
}

/**
 * Whether a saved check predates the current rates for its category: kept
 * before the latest vintage took effect and now past that day, or priced on a
 * vintage the freshness rules already call stale. The rerun itself always
 * re-prices from scratch; this only tells the reader a fresh look is due.
 */
export function savedCheckDueNote(
  category: SavedCheckCategory,
  savedAt: number,
  now: Date = new Date(),
): string | null {
  const pool: readonly RateCardMeta[] =
    category === "medical" || category === "household"
      ? MEDICAL_PLANS
      : category === "insurance"
        ? INSURANCE_PLANS
        : [...CREDIT_OFFERS, ...CREDIT_CARD_OFFERS, ...HOME_LOAN_OFFERS];
  let latest: RateCardMeta | null = null;
  let latestMs = Number.NEGATIVE_INFINITY;
  for (const row of pool) {
    const ms = Date.parse(`${row.effectiveFrom}T00:00:00Z`);
    if (!Number.isNaN(ms) && ms > latestMs) {
      latestMs = ms;
      latest = row;
    }
  }
  if (!latest) return null;
  if (savedAt < latestMs && now.getTime() >= latestMs) {
    return isPublishedRateCard(latest)
      ? "New rates are out since you saved this"
      : "Rates were revalidated since you saved this";
  }
  if (rateCardFreshness(latest, now).status === "stale") return "Rates may be out of date";
  return null;
}

/**
 * Where a figure comes from: the publisher, the effective date and the
 * document or dataset version behind the row. Published rows link to the
 * publisher's own table; indicative rows state plainly that there is no
 * published table to open, instead of rendering nothing.
 */
/**
 * One-tap trail behind a figure: expands the exact rate-table row the price
 * was read from, with publisher, source type, date and version. The summary
 * stays a single tap on every screen size.
 */
export function WhyThisPrice({
  productId,
  offer,
  className = "",
}: {
  productId: string;
  offer?: InlineOffer;
  className?: string;
}) {
  const source = rateCardFor(productId);
  const facts = rateRowFacts(productId);
  const benchmark = HOME_LOAN_OFFERS.find((row) => row.id === productId);
  if (!source || facts.length === 0) return null;
  return (
    <details data-why-price="" className={className}>
      <summary className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 text-callout font-medium text-ink-muted underline-offset-4 transition-colors duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
        <span>Why this price?</span>
        {/* An indicative dataset is the catch: keep that label outside the
            disclosure, where it is visible before the figures are read. */}
        {!source.published && (
          <span className="ml-auto rounded-full bg-inset px-2.5 py-1 text-caption font-medium text-ink-muted">
            Indicative rates
          </span>
        )}
        <CaretDown aria-hidden className={source.published ? "ml-auto shrink-0" : "shrink-0"} />
      </summary>
      <div className="mt-1 rounded-input bg-inset/60 px-3 py-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <p className="text-callout font-semibold text-ink">
            The rate-table row behind every figure for {source.publisher}.
          </p>
          {source.published && (
            <span className="rounded-full bg-inset px-2.5 py-1 text-caption font-medium text-ink-muted">
              Published rates
            </span>
          )}
        </div>
        {offer?.productId === productId &&
          offer.annualPremiumZar !== undefined &&
          offer.annualShortfallZar !== undefined &&
          offer.annualTotalZar !== undefined && (
            <p className="mt-2 tabular-nums">
              {formatZar(offer.annualPremiumZar)} in premiums +{" "}
              {formatZar(offer.annualShortfallZar)} in expected care ={" "}
              {formatZar(offer.annualTotalZar)} a year
            </p>
          )}
        <dl className="mt-2 flex flex-col divide-y divide-line/70 text-callout">
          {facts.map((fact) => (
            <div key={fact.label} className="flex items-baseline justify-between gap-3 py-1.5">
              <dt className="text-ink-muted">{fact.label}</dt>
              <dd className="min-w-0 px-0.5 text-right font-medium wrap-anywhere text-ink tabular-nums">
                {fact.value}
              </dd>
            </div>
          ))}
        </dl>
        {source.published && source.meta.sourceUrl && (
          <a
            href={source.meta.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-2 inline-flex min-h-11 items-center gap-1 text-callout font-medium text-ink underline-offset-4 transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Open the publisher&apos;s rate table
            <ArrowSquareOut aria-hidden className="size-3.5" />
          </a>
        )}
        <p className="mt-1 text-callout text-ink-muted">
          {benchmark && (
            <a
              className="flex min-h-11 items-center gap-1 font-medium text-ink underline"
              href={benchmark.benchmarkUrl}
              target="_blank"
              rel="noreferrer"
            >
              SARB prime on {formatEffectiveDate(benchmark.benchmarkDate)}
              <ArrowSquareOut aria-hidden className="size-3.5" />
            </a>
          )}
          Estimates use the rates in this row. The provider confirms final terms.
        </p>
      </div>
    </details>
  );
}

export function RateCardNote({
  productId,
  className = "",
}: {
  productId: string;
  className?: string;
}) {
  const source = rateCardFor(productId);
  if (!source) return null;
  const { publisher, meta, published } = source;
  const current = published ? publishedRateCardIsCurrent(meta) : indicativeDatasetIsCurrent(meta);

  return (
    <div className={`flex items-start gap-3 text-caption text-ink-muted ${className}`}>
      <ProviderTile name={publisher} size="sm" className="mt-0.5" />
      <div className="min-w-0">
        <p>
          <SealCheck
            aria-hidden
            className={`mr-1 inline size-3.5 align-[-2px] ${current ? "text-verify" : "text-warn"}`}
            weight="fill"
          />
          <span className="font-medium text-ink">{publisher}</span>{" "}
          {published ? "rate card" : "indicative dataset"}, effective{" "}
          <span className="tabular-nums">{formatEffectiveDate(meta.effectiveFrom)}</span>
          {current ? "" : ", this may be out of date"}
        </p>
        <p className="text-ink-subtle">{meta.rateCardVersion}</p>
        {published && meta.sourceUrl ? (
          <a
            href={meta.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-1 inline-flex min-h-11 items-center gap-1 font-medium text-ink underline-offset-4 transition-colors duration-micro ease-ui active:underline [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Open the publisher&apos;s rate table
            <ArrowSquareOut aria-hidden className="size-3.5" />
          </a>
        ) : (
          <p className="mt-1 text-ink-subtle">
            No published rate table behind this figure. The rates are illustrative.
          </p>
        )}
      </div>
    </div>
  );
}
