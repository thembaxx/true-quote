"use client";
import { useState } from "react";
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
  const [cover, setCover] = useState(inputs.sumInsuredZar);
  const row = searchInsurance({ ...inputs, sumInsuredZar: cover, limit: undefined }).quotes.find(
    (q) => q.planId === offer.productId,
  );
  return (
    <div data-inline-adjustment="" className="rounded-input bg-inset/60 p-3">
      <Stepper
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
            <p>Excess {formatZar(row.excessZar)}</p>
            <p>Estimate for {formatZar(cover)} cover</p>
            <strong>
              {formatZar(row.monthlyPremiumZar)} a month · {formatZar(row.annualPremiumZar)} a year
            </strong>
          </>
        ) : (
          "That cover amount isn’t priced for this plan in these tables. Try another amount."
        )}
      </div>
    </div>
  );
}
