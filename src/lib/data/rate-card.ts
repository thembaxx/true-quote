/**
 * Provenance shared by every rate row, medical or not.
 *
 * A published row names the document it was read from: `sourceUrl` is the
 * scheme's or lender's own table, `rateCardVersion` names that document and
 * `effectiveFrom` is its first day. An indicative row has no published table
 * behind it, so `sourceUrl` is null by design. Inventing a URL for an
 * illustrative rate would break the promise every figure traces back to a
 * rate table, so the absence is stated, not papered over.
 */
export interface RateCardMeta {
  /** First day these figures apply, ISO 8601 date (`yyyy-mm-dd`). */
  effectiveFrom: string;
  /** Rolling lender pages are rechecked separately from annual scheme cards. */
  reviewedOn?: string;
  /** Dated shared market assumption, reviewed independently of the lender fee. */
  benchmarkDate?: string;
  /** The document or dataset version the row was read from. */
  rateCardVersion: string;
  /** The publisher's own document, or null for an indicative dataset row. */
  sourceUrl: string | null;
}

/**
 * The insurance datasets are indicative rates with no published
 * rate card behind them (see the Honesty rules in README.md): no provider
 * publishes the per-mille / flat-rate tables this dataset models, so there
 * is no publisher document to cite and `sourceUrl` stays null.
 *
 * Revalidated 2026-12-08 (plan 013), figures retained. The review checked:
 * the NCA fee caps against current prescribed maxima (initiation
 * R1 050 excl. VAT and service fee R60 excl. VAT are still the prescribed
 * ceilings in 2026 reporting, i.e. the R1 207.50 and R69 incl. VAT used
 * here); the loan nominal rates against lenders' published 2026
 * personalised ranges (from roughly 12% to the repo + 21% unsecured
 * ceiling; this dataset's 18.75%-22% sits mid-range); term life against
 * published 2026 ranges (roughly R150-R350 a month per R1m for a healthy
 * person in their 30s; this dataset's per-mille sits at the top of that
 * range because it prices age only over 60); and car per-mille against
 * published comprehensive averages (roughly R800-R1 400 a month across the
 * market, which includes financed and high-risk books this sum-insured-only
 * model does not price, so direct-insurer entry rates sit below it).
 * Retained as illustrative midpoints under those checks, not as any
 * provider's tariff. `effectiveFrom` is the revalidation month's start.
 */
export const INDICATIVE_2026_META: RateCardMeta = {
  effectiveFrom: "2026-12-01",
  rateCardVersion:
    "Indicative dataset, revalidated Dec 2026 (illustrative rates, not a published rate card)",
  sourceUrl: null,
};

/** An indicative dataset must be revalidated inside this window. */
export const INDICATIVE_REVIEW_WINDOW_MONTHS = 24;

function parseEffectiveFrom(meta: RateCardMeta): Date | null {
  const effective = new Date(`${meta.effectiveFrom}T00:00:00Z`);
  return Number.isNaN(effective.getTime()) ? null : effective;
}

/** A row is published when it cites a document the publisher serves over https. */
export function isPublishedRateCard(meta: RateCardMeta): boolean {
  return meta.sourceUrl !== null && /^https:\/\//.test(meta.sourceUrl);
}

/**
 * A published rate card is current while its effective year is the current
 * year or later. A scheme or lender year is annual: once the calendar year
 * turns, last year's card is superseded even if its twelve months have not
 * run out, so it stops being trusted until the data is refreshed.
 */
export function publishedRateCardIsCurrent(meta: RateCardMeta, now: Date = new Date()): boolean {
  const effective = parseEffectiveFrom(meta);
  if (!effective) return false;
  if (meta.reviewedOn || meta.benchmarkDate)
    return now.getTime() < (rateCardStaleFrom(meta)?.getTime() ?? 0);
  return effective.getUTCFullYear() >= now.getUTCFullYear();
}

/**
 * An indicative dataset carries no publisher's effective date to check
 * against, so it is current only inside its review window: revalidated
 * within `INDICATIVE_REVIEW_WINDOW_MONTHS` of its vintage, never from the
 * future. Past the window the check fails until a person revalidates or
 * replaces the figures, instead of illustrative rates quietly ageing.
 */
export function indicativeDatasetIsCurrent(
  meta: RateCardMeta,
  now: Date = new Date(),
  windowMonths: number = INDICATIVE_REVIEW_WINDOW_MONTHS,
): boolean {
  const effective = parseEffectiveFrom(meta);
  if (!effective) return false;
  const months =
    (now.getUTCFullYear() - effective.getUTCFullYear()) * 12 +
    (now.getUTCMonth() - effective.getUTCMonth());
  return months >= 0 && months <= windowMonths;
}

/** A card or vintage inside this many days of lapsing is reported as due soon. */
export const RATE_CARD_DUE_SOON_DAYS = 90;

export type RateCardFreshnessStatus = "current" | "due-soon" | "stale";

/**
 * The first day a row stops being current, derived from the same rules as
 * the predicates above: 1 January of the year after a published card's
 * effective year, or the first day past an indicative dataset's review
 * window. Null when the effective date cannot be read. The freshness check
 * pins both boundaries against the predicates, so the reporting date and
 * the check that fails can never drift apart.
 */
export function rateCardStaleFrom(meta: RateCardMeta): Date | null {
  const effective = parseEffectiveFrom(meta);
  if (!effective) return null;
  if (isPublishedRateCard(meta)) {
    const reviewDeadline = (date: string) => Date.parse(date + "T00:00:00Z") + 90 * 86400000;
    const feeExpiry = meta.reviewedOn
      ? reviewDeadline(meta.reviewedOn)
      : Date.UTC(effective.getUTCFullYear() + 1, 0, 1);
    const expiry = meta.benchmarkDate
      ? Math.min(feeExpiry, reviewDeadline(meta.benchmarkDate))
      : feeExpiry;
    return Number.isFinite(expiry) ? new Date(expiry) : null;
  }
  return new Date(
    Date.UTC(
      effective.getUTCFullYear(),
      effective.getUTCMonth() + INDICATIVE_REVIEW_WINDOW_MONTHS + 1,
      1,
    ),
  );
}

/** Where a row stands against its stale date: current, due soon, or stale. */
export function rateCardFreshness(
  meta: RateCardMeta,
  now: Date = new Date(),
): {
  status: RateCardFreshnessStatus;
  staleFrom: Date | null;
  daysUntilStale: number | null;
} {
  const staleFrom = rateCardStaleFrom(meta);
  if (!staleFrom) return { status: "stale", staleFrom: null, daysUntilStale: null };
  const daysUntilStale = Math.ceil((staleFrom.getTime() - now.getTime()) / 86_400_000);
  // An indicative vintage dated in the future is not current yet, matching
  // indicativeDatasetIsCurrent; a published card dated ahead is current.
  const effective = parseEffectiveFrom(meta);
  const notYetEffective =
    !isPublishedRateCard(meta) && effective !== null && now.getTime() < effective.getTime();
  const status: RateCardFreshnessStatus =
    notYetEffective || daysUntilStale <= 0
      ? "stale"
      : daysUntilStale <= RATE_CARD_DUE_SOON_DAYS
        ? "due-soon"
        : "current";
  return { status, staleFrom, daysUntilStale };
}
