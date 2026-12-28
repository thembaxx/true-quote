import { CREDIT_CARD_OFFERS } from "@/lib/data/credit-cards";
import { CREDIT_OFFERS } from "@/lib/data/credit-offers";
import { currentHomeLoans } from "@/lib/data/home-loans";
import { INSURANCE_PLANS } from "@/lib/data/insurance-plans";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import { rateCardFreshness, type RateCardMeta } from "@/lib/data/rate-card";
import type { DeskCategory } from "@/lib/categories";

/**
 * Runtime freshness circuit-breaker.
 *
 * The freshness check fails CI when a rate row lapses, and the ops audit warns
 * before it does. This guard closes the last gap: if a deployed server is still
 * running when a row passes its stale date, the touched category is paused by
 * the same kill-switch path as a manual pause, so no figure is priced from a
 * rate card we no longer trust. Pure over its dataset inputs, so the rule is
 * unit-tested on synthetic dates without touching the live tables.
 */
export type FreshnessDatasets = Record<DeskCategory, readonly RateCardMeta[]>;

// Mortgage schedules expire individually before pricing. An expired bank must
// not disable unrelated credit cards or personal loans.
export function liveDatasets(now = new Date()): FreshnessDatasets {
  return {
    medical: MEDICAL_PLANS,
    insurance: INSURANCE_PLANS,
    credit: [...CREDIT_OFFERS, ...CREDIT_CARD_OFFERS, ...currentHomeLoans(now)],
  };
}

/** Categories with at least one stale rate row at `now`. */
export function staleCategories(
  datasets: FreshnessDatasets | undefined = undefined,
  now: Date = new Date(),
): Set<DeskCategory> {
  datasets ??= liveDatasets(now);
  const stale = new Set<DeskCategory>();
  for (const category of Object.keys(datasets) as DeskCategory[]) {
    const rows = datasets[category] ?? [];
    if (rows.some((meta) => rateCardFreshness(meta, now).status === "stale")) {
      stale.add(category);
    }
  }
  return stale;
}
