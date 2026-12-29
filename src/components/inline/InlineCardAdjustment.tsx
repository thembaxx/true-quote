"use client";
import { useState } from "react";
import type { InlineAdjustmentContext, InlineOffer } from "@/lib/inline-result";
import { formatZar } from "@/lib/engine/money";
import { Stepper } from "@/components/ui/Stepper";
import { BalanceChart } from "../BalanceChart";

import { CREDIT_CARD_OFFERS } from "@/lib/data/credit-cards";
import { cardPayoff, searchCreditCard, searchCreditCards } from "@/lib/engine/credit-card";

export function InlineCardAdjustment({
  inputs,
  offer,
}: {
  inputs: Extract<InlineAdjustmentContext, { kind: "credit-card-limit" | "credit-card-payoff" }>;
  offer: InlineOffer;
}) {
  const limit = inputs.kind === "credit-card-limit";
  const [amount, setAmount] = useState(limit ? inputs.desiredLimitZar : inputs.monthlyPaymentZar);
  const card = CREDIT_CARD_OFFERS.find((c) => c.id === offer.productId);
  function estimate() {
    if (!card) return "This card is no longer priced in these tables. Request a fresh comparison.";
    if (inputs.kind === "credit-card-limit") {
      const row = searchCreditCards({
        ...inputs,
        desiredLimitZar: amount,
        limit: undefined,
      }).options.find((o) => o.offerId === offer.productId);
      return row ? (
        <>
          Requested {formatZar(amount)}.{" "}
          {card.maxLimitZar !== undefined && <>Published maximum {formatZar(card.maxLimitZar)}. </>}
          Approval depends on the issuer.
        </>
      ) : card.maxLimitZar !== undefined && amount > card.maxLimitZar ? (
        "Above the published maximum of " + formatZar(card.maxLimitZar) + ". Try another limit."
      ) : (
        "No published rate for this limit. Try another amount."
      );
    }
    if (card.maxAnnualRatePct === undefined)
      return "Check your card statement for the rate and monthly fee.";
    const row = searchCreditCard({
      ...inputs,
      monthlyPaymentZar: amount,
      limit: undefined,
    }).options.find((o) => o.offerId === offer.productId);
    if (!row) {
      const payoff = cardPayoff(
        { annualRatePct: card.maxAnnualRatePct, monthlyFeeZar: card.monthlyFeeZar },
        inputs.balanceZar,
        amount,
      );
      if (!payoff.settleable)
        return payoff.months === 0
          ? "This payment won’t reduce the balance after interest and fees. Increase the payment."
          : "The balance does not settle within the modelled period. Increase the payment.";
      return "This balance isn’t priced for this card in these tables.";
    }
    const end = row.balanceTrend.at(-1);
    return (
      <>
        {amount !== inputs.monthlyPaymentZar && <p className="text-catch">{row.finePrintCatch}</p>}
        <dl className="space-y-1 tabular-nums">
          <div className="flex flex-wrap justify-between gap-x-2 text-ink-muted">
            <dt>Estimated cost</dt>
            <dd>{formatZar(row.totalCostZar)}</dd>
          </div>
          <div className="flex flex-wrap justify-between gap-x-2 font-semibold">
            <dt>Total repayable</dt>
            <dd>{formatZar(row.totalRepayableZar)}</dd>
          </div>
        </dl>
        <p className="mt-2 border-t border-line pt-2 text-ink-muted">
          Balance {formatZar(inputs.balanceZar)} {end && <>to {formatZar(end.balanceZar)}</>} in{" "}
          {row.monthsToSettle} {row.monthsToSettle === 1 ? "month" : "months"}
        </p>
        <BalanceChart key={amount} points={row.balanceTrend} />
      </>
    );
  }
  return (
    <div data-inline-adjustment="" className="rounded-input bg-inset/60 p-3">
      <Stepper
        format={formatZar}
        displayFormatted
        label={limit ? "Desired limit in rand" : "Monthly payment in rand"}
        min={100}
        max={1000000}
        step={limit ? 1000 : 100}
        value={amount}
        onChange={setAmount}
      />
      <div role="status" className="mt-2 text-callout">
        {estimate()}
      </div>
    </div>
  );
}
