"use client";
import { AdjustedMonthly } from "@/components/inline/AdjustedMonthly";
import { useTurnValue } from "@/components/turn-state-context";
import type { InlineAdjustmentContext, InlineOffer } from "@/lib/inline-result";
import { formatZar } from "@/lib/engine/money";
import { Stepper } from "@/components/ui/Stepper";
import { searchInsurance } from "@/lib/engine/insurance";

export function InlineInsuranceAdjustment({
  inputs,
  offer,
}: {
  inputs: Extract<InlineAdjustmentContext, { kind: "insurance" }>;
  offer: InlineOffer;
}) {
  const [cover, setCover] = useTurnValue<number>("coverZar", inputs.sumInsuredZar);
  const row = searchInsurance({ ...inputs, sumInsuredZar: cover, limit: undefined }).quotes.find(
    (q) => q.planId === offer.productId,
  );
  return (
    <div data-inline-adjustment="" className="rounded-input bg-inset/60 p-3">
      <Stepper
        format={formatZar}
        displayFormatted
        label="Cover amount in rand"
        min={1000}
        max={100000000}
        step={inputs.sumInsuredZar >= 100000 ? 10000 : 1000}
        value={cover}
        onChange={setCover}
      />
      <div role="status" className="mt-2 text-callout">
        {row && cover === inputs.sumInsuredZar ? (
          <p className="text-ink-muted">
            {formatZar(row.annualPremiumZar)} a year for {formatZar(cover)} cover
          </p>
        ) : row ? (
          <>
            {row.finePrintCatch !== offer.finePrintCatch && (
              <p className="text-catch">{row.finePrintCatch}</p>
            )}
            <dl className="space-y-1 tabular-nums">
              <div className="flex flex-wrap justify-between gap-x-2 text-catch">
                <dt>Excess</dt>
                <dd>{formatZar(row.excessZar)}</dd>
              </div>
              <AdjustedMonthly original={offer.monthlyZar} adjusted={row.monthlyPremiumZar} />
              <div className="flex flex-wrap justify-between gap-x-2">
                <dt>Adjusted annual</dt>
                <dd>{formatZar(row.annualPremiumZar)}</dd>
              </div>
            </dl>
          </>
        ) : (
          "That cover amount isn’t priced for this plan in these tables. Try another amount."
        )}
      </div>
    </div>
  );
}
