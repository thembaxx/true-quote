"use client";
import { AdjustedMonthly } from "@/components/inline/AdjustedMonthly";
import { useState } from "react";
import type { InlineAdjustmentContext, InlineOffer } from "@/lib/inline-result";
import { formatZar } from "@/lib/engine/money";
import { terms } from "@/lib/entry-values";
import { searchCredit } from "@/lib/engine/credit";
import { searchHomeLoan } from "@/lib/engine/home-loan";

export function InlineLoanAdjustment({
  inputs,
  offer,
}: {
  inputs: Extract<InlineAdjustmentContext, { kind: "credit" | "home-loan" }>;
  offer: InlineOffer;
}) {
  const [termMonths, setTerm] = useState(inputs.termMonths);
  const home = inputs.kind === "home-loan";
  const choices = [
    ...new Set([...(home ? terms.home : terms.personal).choices, inputs.termMonths]),
  ].sort((a, b) => a - b);
  const row = (home ? searchHomeLoan : searchCredit)({
    ...inputs,
    termMonths,
    limit: undefined,
  }).options.find((o) => o.offerId === offer.productId);
  return (
    <div data-inline-adjustment="" className="rounded-input bg-inset/60 p-3">
      <label className="flex flex-wrap items-center justify-between gap-2">
        Repayment term
        <select
          className="min-h-11 rounded-input bg-shell px-2"
          value={termMonths}
          onChange={(e) => setTerm(Number(e.target.value))}
        >
          {choices.map((n) => (
            <option key={n} value={n}>
              {n} months
            </option>
          ))}
        </select>
      </label>
      <div role="status" className="mt-2 text-callout">
        {row ? (
          <>
            {termMonths !== inputs.termMonths && <p className="text-catch">{row.finePrintCatch}</p>}
            {termMonths !== inputs.termMonths && (
              <dl className="my-2 space-y-1 tabular-nums">
                <AdjustedMonthly original={offer.monthlyZar} adjusted={row.monthlyTotalZar} />
              </dl>
            )}
            <p className="flex flex-wrap justify-between gap-x-2 text-ink-muted">
              Cost of credit <span className="tabular-nums">{formatZar(row.totalCostZar)}</span>
            </p>
            <strong className="mt-1 flex flex-wrap justify-between gap-x-2 font-semibold">
              Total repayable{" "}
              <span className="tabular-nums">{formatZar(row.totalRepayableZar)}</span>
            </strong>
          </>
        ) : (
          "This lender does not price that term in these tables. Try another term."
        )}
      </div>
    </div>
  );
}
