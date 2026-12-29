"use client";
import { useState } from "react";
import { CostView, CostFigure, type CostPeriod } from "../ui/CostView";
import { useTurnValue } from "@/components/turn-state-context";
import type { InlineAdjustmentContext, InlineOffer } from "@/lib/inline-result";
import { formatZar, toCents, toZar } from "@/lib/engine/money";
import { Stepper } from "@/components/ui/Stepper";
import { policyCost, searchInsurance } from "@/lib/engine/insurance";

export function InlineInsuranceAdjustment({
  inputs,
  offer,
}: {
  inputs: Extract<InlineAdjustmentContext, { kind: "insurance" }>;
  offer: InlineOffer;
}) {
  const [period, setPeriod] = useState<CostPeriod>("annual");
  const [cover, setCover] = useTurnValue<number>("coverZar", inputs.sumInsuredZar);
  const row = searchInsurance({ ...inputs, sumInsuredZar: cover, limit: undefined }).quotes.find(
    (q) => q.planId === offer.productId,
  );
  const adjusted = cover !== inputs.sumInsuredZar;
  const phone = inputs.product === "phone";
  const costs = row && policyCost(toCents(row.annualPremiumZar), true, toCents(row.excessZar));
  return (
    <div
      data-inline-adjustment=""
      className="grid grid-cols-1 min-w-0 gap-3 border-y border-line py-3"
    >
      <Stepper
        format={formatZar}
        displayFormatted
        label={phone ? "Purchase price in rand" : "Cover amount in rand"}
        min={phone ? 1 : 1000}
        max={100000000}
        step={inputs.sumInsuredZar >= 100000 ? 10000 : 1000}
        value={cover}
        onChange={setCover}
      />
      {row && costs ? (
        <>
          {row.finePrintCatch !== offer.finePrintCatch && (
            <p className="text-catch">{row.finePrintCatch}</p>
          )}
          {adjusted && (
            <div className="flex flex-wrap justify-between gap-2 text-catch">
              <span>{phone ? "First damage excess after day 90" : "Excess"}</span>
              <strong className="tabular-nums">{formatZar(row.excessZar)}</strong>
            </div>
          )}
          <CostView value={period} onChange={setPeriod} claims={inputs.product !== "life"} />
          <CostFigure
            period={period}
            monthly={formatZar(row.monthlyPremiumZar)}
            annual={formatZar(row.annualPremiumZar)}
            withClaim={inputs.product === "life" ? undefined : formatZar(toZar(costs.withClaim))}
          />
          {period === "withClaim" && (
            <p className="text-ink-muted">
              Includes twelve unchanged premiums and {formatZar(row.excessZar)} for{" "}
              {phone ? "one damage claim after day 90" : "one claim"}. No payout is assumed.
            </p>
          )}
        </>
      ) : (
        <p role="status" className="text-catch">
          No rate for this amount in these tables. Try another{" "}
          {phone ? "purchase price" : "cover amount"}.
        </p>
      )}
      {adjusted && (
        <button
          type="button"
          className="min-h-11 justify-self-start text-accent"
          onClick={() => setCover(inputs.sumInsuredZar)}
        >
          Reset to {formatZar(inputs.sumInsuredZar)}
        </button>
      )}
    </div>
  );
}
