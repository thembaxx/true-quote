"use client";

import type { InlineOffer } from "@/lib/inline-result";
import { keepMoneyTogether } from "@/lib/keep-money";

/**
 * The leading catch of every option on one screen, before any price. Built
 * only from verified card catches in the same order as the answer; it adds no
 * figure and no ranking of its own.
 */
export function CatchComparison({ offers }: { offers: readonly InlineOffer[] }) {
  if (offers.length < 2 || offers.some((offer) => !offer.finePrintCatch)) return null;
  return (
    <details data-catch-comparison="" className="mt-3 w-full text-left">
      <summary className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 text-callout font-medium text-accent underline-offset-4 transition-colors duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
        Compare catches across all {offers.length} options
      </summary>
      <ul className="mt-1 flex flex-col divide-y divide-catch/20 rounded-row border border-catch/25 bg-catch-soft/55 px-3.5">
        {offers.map((offer) => (
          <li key={offer.productId} className="py-3">
            <p className="text-footnote font-semibold text-ink">
              {offer.provider} · {offer.name}
            </p>
            <p className="mt-1 text-pretty text-callout text-ink">
              {keepMoneyTogether(offer.finePrintCatch)}
            </p>
          </li>
        ))}
      </ul>
      <p className="mt-1.5 text-caption text-ink-muted">
        Catches before any price. Compare all options below for the amounts.
      </p>
    </details>
  );
}
