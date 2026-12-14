"use client";

import { ArrowSquareOut, SealCheck } from "@phosphor-icons/react";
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

/** The provenance behind one product, whichever table priced it. */
export interface RateCardSource {
  publisher: string;
  meta: RateCardMeta;
  /** True when a publisher document stands behind the row (medical today). */
  published: boolean;
}

/** The rate row behind a product in any category, or null when unknown. */
export function rateCardFor(productId: string): RateCardSource | null {
  const medical = MEDICAL_PLANS.find((plan) => plan.id === productId);
  if (medical) return { publisher: medical.scheme, meta: medical, published: true };
  const insurance = INSURANCE_PLANS.find((plan) => plan.id === productId);
  if (insurance) {
    return {
      publisher: insurance.provider,
      meta: insurance,
      published: isPublishedRateCard(insurance),
    };
  }
  const credit = CREDIT_OFFERS.find((offer) => offer.id === productId);
  if (credit) {
    return { publisher: credit.lender, meta: credit, published: isPublishedRateCard(credit) };
  }
  const card = CREDIT_CARD_OFFERS.find((offer) => offer.id === productId);
  if (card) {
    return { publisher: card.issuer, meta: card, published: isPublishedRateCard(card) };
  }
  const homeLoan = HOME_LOAN_OFFERS.find((offer) => offer.id === productId);
  if (homeLoan) {
    return { publisher: homeLoan.lender, meta: homeLoan, published: isPublishedRateCard(homeLoan) };
  }
  return null;
}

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
          {published ? "rate card" : "indicative dataset"} · effective{" "}
          <span className="tabular-nums">{formatEffectiveDate(meta.effectiveFrom)}</span>
          {current ? "" : " · this may be out of date"}
        </p>
        <p className="text-ink-subtle">{meta.rateCardVersion}</p>
        {published && meta.sourceUrl ? (
          <a
            href={meta.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-1 inline-flex min-h-11 items-center gap-1 font-medium text-accent underline-offset-4 transition-colors duration-micro ease-ui active:text-accent-deep active:underline [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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
