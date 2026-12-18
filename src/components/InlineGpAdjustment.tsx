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
}: {
  initial?: number;
  offers: InlineOffer[];
  best: InlineOffer;
}) {
  const [visits, setVisits] = useState(initial >= 0 && initial <= MAX_GP_VISITS ? initial : 0);
  const second = offers.find(
    (offer) => offer.productId !== best.productId && offer.category === best.category,
  );
  if (!second) return null;
  const result = compareGp(best, second, visits);
  if (!result) return null;
  const equal = result.first === result.second;
  const cheaper = result.first < result.second ? best : second;
  const gap = Math.abs(result.first - result.second);

  return (
    <div data-inline-adjustment="" className="rounded-input bg-inset/60 px-3 py-2">
      <div className="flex flex-col gap-1">
        <Stepper
          inline
          label="GP visits a year"
          value={visits}
          min={0}
          max={MAX_GP_VISITS}
          onChange={setVisits}
        />
        <dl className="grid min-w-0 flex-1 gap-0.5">
          {[
            { offer: best, amount: result.first },
            { offer: second, amount: result.second },
          ].map(({ offer, amount }) => (
            <div
              key={offer.productId}
              className="flex flex-wrap items-baseline justify-between gap-x-2"
            >
              <dt className="min-w-0 break-words text-footnote text-ink-muted">{offer.provider}</dt>
              <dd className="figure shrink-0 text-footnote font-semibold text-ink">
                {formatZar(amount)}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <p role="status" className="mt-1 text-footnote text-ink">
        {equal
          ? `Equal annual cost at ${visits} ${visits === 1 ? "visit" : "visits"}.`
          : `${cheaper.provider}: ${formatZar(gap)} less a year`}
      </p>
    </div>
  );
}
