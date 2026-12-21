"use client";

import { AdjustedMonthly } from "@/components/inline/AdjustedMonthly";
import { useState } from "react";
import { Select } from "@/components/ui/Select";
import { BalanceChart } from "../BalanceChart";
import { formatZar } from "@/lib/engine/money";
import { searchCredit } from "@/lib/engine/credit";
import { terms } from "@/lib/entry-values";
import type { InlineOffer } from "@/lib/inline-result";
import { signal } from "@/lib/quality";
import { LockQuoteButton } from "./LockQuoteButton";
import { draftNumber, liveDraftKey, usePersistLiveDraft, useScenarioDraft } from "./useLiveDraft";

export function LoanTermPreview({
  inputs,
  offer,
  turnId,
}: {
  inputs: { principalZar: number; termMonths: number };
  offer: InlineOffer;
  turnId: string;
}) {
  const draftKey = liveDraftKey(turnId, `decision-term.${offer.productId}`);
  const draft = useScenarioDraft(draftKey);
  const [term, setTerm] = useState(() =>
    Math.round(
      draftNumber(draft, "term", inputs.termMonths, terms.personal.min, terms.personal.max),
    ),
  );
  usePersistLiveDraft(draftKey, { term });
  const choices = [...new Set([...terms.personal.choices, inputs.termMonths, term])].sort(
    (a, b) => a - b,
  );
  const adjusted = term !== inputs.termMonths;
  // Hold the lender and principal fixed; never substitute another lender when this one drops out.
  const option = adjusted
    ? searchCredit({ ...inputs, termMonths: term }).options.find(
        (row) => row.offerId === offer.productId,
      )
    : undefined;

  return (
    <div data-inline-adjustment="" className="space-y-2 rounded-input bg-inset/60 p-3 text-body">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-callout">Repayment term</span>
        <Select
          className="[&>button]:min-h-11 [&>button]:border-0 [&>button]:bg-shell"
          label="Repayment term"
          value={String(term)}
          options={choices.map((months) => ({ value: String(months), label: `${months} months` }))}
          onChange={(value) => {
            if (Number(value) !== term) signal("decision-term-changed");
            setTerm(Number(value));
          }}
        />
      </div>
      <div role="status" className="space-y-2">
        {adjusted && option ? (
          <>
            <p className="text-catch">{option.finePrintCatch}</p>
            <dl className="space-y-1 text-callout tabular-nums">
              <AdjustedMonthly original={offer.monthlyZar} adjusted={option.monthlyTotalZar} />
              {offer.attributes?.totalCostZar !== undefined && (
                <div className="mt-2 flex flex-wrap justify-between gap-x-2 border-t border-line pt-2 text-ink-muted">
                  <dt>Credit cost · {inputs.termMonths} months</dt>
                  <dd>{formatZar(offer.attributes.totalCostZar)}</dd>
                </div>
              )}
              <div className="flex flex-wrap justify-between gap-x-2">
                <dt>Credit cost · {term} months</dt>
                <dd>{formatZar(option.totalCostZar)}</dd>
              </div>
              <div className="flex flex-wrap justify-between gap-x-2 font-semibold">
                <dt>Total repayable · {term} months</dt>
                <dd>{formatZar(option.totalRepayableZar)}</dd>
              </div>
            </dl>
          </>
        ) : adjusted ? (
          <p className="text-catch">
            This lender doesn’t price that amount over {term} months in these tables. Try another
            term.
          </p>
        ) : (
          <div className="text-callout">
            {offer.attributes?.totalCostZar !== undefined && (
              <p className="flex flex-wrap justify-between gap-x-2 text-ink-muted">
                Cost of credit{" "}
                <span className="tabular-nums">{formatZar(offer.attributes.totalCostZar)}</span>
              </p>
            )}
            {offer.attributes?.totalRepayableZar !== undefined && (
              <strong className="mt-1 flex flex-wrap justify-between gap-x-2 font-semibold">
                Total repayable{" "}
                <span className="tabular-nums">
                  {formatZar(offer.attributes.totalRepayableZar)}
                </span>
              </strong>
            )}
          </div>
        )}
      </div>
      {option && <BalanceChart key={term} points={option.balanceTrend} />}
      {adjusted && (
        <div className="flex flex-wrap items-center gap-x-4">
          {option && (
            <LockQuoteButton
              productId={option.offerId}
              category="credit"
              provider={option.lender}
              name={option.product}
              monthlyZar={option.monthlyTotalZar}
              inputs={{ ...inputs, termMonths: term }}
              finePrintCatch={option.finePrintCatch}
              riskLabel="Cost of credit, over the term"
              riskZar={option.totalCostZar}
              turnId={turnId}
              label="Shortlist adjusted offer"
            />
          )}
          <button
            type="button"
            className="min-h-11 text-accent underline"
            onClick={() => setTerm(inputs.termMonths)}
          >
            Reset repayment term
          </button>
        </div>
      )}
    </div>
  );
}
