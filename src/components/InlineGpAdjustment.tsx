"use client";

import { useState } from "react";
import { Stepper } from "@/components/ui/Stepper";
import { compareGp, MAX_GP_VISITS } from "@/lib/engine/explore";
import { formatZar } from "@/lib/engine/money";
import type { InlineOffer } from "@/lib/inline-result";

/**
 * One relevant adjustment for a medical comparison: expected GP visits.
 * The annual cost of the top two plans updates from the rate table as the
 * count changes. No figure is invented; compareGp reads the same benchmark
 * the full GP tool uses.
 */
export function InlineGpAdjustment({
  offers,
  best,
  initial = 0,
  onVisitsChange,
}: {
  initial?: number;
  onVisitsChange?: (visits: number) => void;
  offers: InlineOffer[];
  best: InlineOffer;
}) {
  const [localVisits, setVisits] = useState(initial >= 0 && initial <= MAX_GP_VISITS ? initial : 0);
  const visits = onVisitsChange ? initial : localVisits;
  const second = offers.find(
    (offer) => offer.productId !== best.productId && offer.category === best.category,
  );
  if (!second) return null;
  const result = compareGp(best, second, visits);
  if (!result) return null;
  const equal = result.first === result.second;
  const cheaper = result.first < result.second ? best : second;
  const label = (offer: InlineOffer) =>
    best.provider === second.provider ? offer.name : offer.provider;
  const gap = Math.abs(result.first - result.second);

  return (
    <div data-inline-adjustment="" className="rounded-input bg-inset/60 px-3 py-2">
      <div className="flex flex-col gap-1">
        <Stepper
          inline
          label={onVisitsChange ? "GP visits per year" : "GP visits a year"}
          value={visits}
          min={0}
          max={MAX_GP_VISITS}
          onChange={onVisitsChange ?? setVisits}
        />
        <span className="text-caption text-ink-muted">Yearly premiums + GP costs only</span>
        <dl className="mt-1 grid min-w-0 grid-cols-2 divide-x divide-line border-t border-line pt-2">
          {[
            { offer: best, amount: result.first },
            { offer: second, amount: result.second },
          ].map(({ offer, amount }) => (
            <div
              key={offer.productId}
              className="grid min-w-0 grid-rows-[1fr_auto] first:pr-2 last:pl-3"
            >
              <dt className="min-w-0 break-words text-caption text-ink-muted">{label(offer)}</dt>
              <dd
                key={amount}
                className="figure wrap-anywhere text-figure-row font-semibold text-ink"
              >
                {formatZar(amount)}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <p role="status" className="mt-1 text-caption font-medium text-verify">
        {equal
          ? `Equal annual cost at ${visits} ${visits === 1 ? "visit" : "visits"}.`
          : `${label(cheaper)} costs ${formatZar(gap)} less a year`}
      </p>
    </div>
  );
}
