"use client";

import { useState } from "react";
import { Select } from "@/components/ui/Select";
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
  const [term, setTerm] = useState(() => Math.round(draftNumber(
    draft, "term", inputs.termMonths, terms.personal.min, terms.personal.max,
  )));
  usePersistLiveDraft(draftKey, { term });
  const choices = [...new Set([...terms.personal.choices, inputs.termMonths, term])].sort((a, b) => a - b);
  const adjusted = term !== inputs.termMonths;
  // Hold the lender and principal fixed; never substitute another lender when this one drops out.
  const option = adjusted
    ? searchCredit({ ...inputs, termMonths: term }).options.find((row) => row.offerId === offer.productId)
    : undefined;

  return (
    <div className="space-y-2 border-t border-line pt-3 text-body">
      <p className="font-semibold text-ink">Try another repayment term</p>
      <p className="text-ink-muted">Same lender and amount. Estimates use the rate tables on this device.</p>
      <Select
        label="Repayment term"
        value={String(term)}
        options={choices.map((months) => ({ value: String(months), label: `${months} months` }))}
        onChange={(value) => {
          if (Number(value) !== term) signal("decision-term-changed");
          setTerm(Number(value));
        }}
      />
      <div role="status" className="space-y-2">
        {adjusted && option ? (
          <>
            <p className="text-catch">{option.finePrintCatch}</p>
            <p>Original: {formatZar(offer.monthlyZar)} a month over {inputs.termMonths} months.</p>
            <p className="font-semibold">
              {formatZar(option.monthlyTotalZar)} a month · {formatZar(option.totalRepayableZar)} total repayable
            </p>
            {offer.attributes?.totalCostZar !== undefined && (
              <p className="text-ink-muted">
                Cost of credit: {formatZar(offer.attributes.totalCostZar)} originally; {formatZar(option.totalCostZar)} at {term} months.
              </p>
            )}
          </>
        ) : adjusted ? (
          <p className="text-catch">This lender doesn’t price that amount over {term} months in these tables. Try another term.</p>
        ) : (
          <p className="text-ink-muted">Showing the original comparison term.</p>
        )}
      </div>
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
          <button type="button" className="min-h-11 text-accent underline" onClick={() => setTerm(inputs.termMonths)}>
            Reset repayment term
          </button>
        </div>
      )}
    </div>
  );
}
