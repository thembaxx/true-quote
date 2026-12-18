"use client";

import dynamic from "next/dynamic";
import { useEffect, useId, useState } from "react";
import { CatchBlock } from "@/components/cards/CardExtras";
import { DecisionBudget } from "@/components/DecisionBudget";
import { useOfferDetail } from "@/components/offer-detail-context";
import { Segmented } from "@/components/ui/Segmented";
import { Stepper } from "@/components/ui/Stepper";
import { productSource } from "@/lib/categories";
import { compareGp, MAX_GP_VISITS } from "@/lib/engine/explore";
import { formatZar } from "@/lib/engine/money";
import type { InlineOffer } from "@/lib/inline-result";
import { useCadencePreference } from "@/lib/ui-preferences";
import { OFFER_NUMERIC_ATTRIBUTES } from "@/lib/verify/fields";
import { signal } from "@/lib/quality";
import { priceScopeNote } from "@/lib/price-scope";
import { replyToOffer, type ReplyTarget } from "@/lib/refine-event";
import {
  draftNumber,
  draftString,
  liveDraftKey,
  usePersistLiveDraft,
  useScenarioDraft,
} from "./live/useLiveDraft";
import { OfferPair } from "./OfferPair";

const InlineInsuranceAdjustment = dynamic(() =>
  import("./inline/InlineInsuranceAdjustment").then((module) => module.InlineInsuranceAdjustment),
);
const LoanTermPreview = dynamic(
  () => import("./live/LoanTermPreview").then((module) => module.LoanTermPreview),
  { loading: () => <p role="status">Loading repayment controls…</p> },
);

function offerLabel(offer: InlineOffer) {
  return `${offer.provider} · ${offer.name}`;
}

export function DecisionAnswer({
  offers,
  first,
  turnId,
  gp,
  initialVisits = 0,
  pair,
  loan,
  insurance,
  budget,
  checkBudget,
  onSelectedOffer,
}: {
  offers: InlineOffer[];
  first: InlineOffer;
  turnId: string;
  gp: boolean;
  initialVisits?: number;
  pair?: boolean;
  insurance?: Extract<import("@/lib/inline-result").InlineAdjustmentContext, { kind: "insurance" }>;
  loan?: { principalZar: number; termMonths: number };
  budget?: number;
  checkBudget?: boolean;
  onSelectedOffer?: (turnId: string, target: ReplyTarget | null) => void;
}) {
  const optionGroup = useId();
  const draftKey = liveDraftKey(turnId, "decision-option");
  const draft = useScenarioDraft(draftKey);
  const [id, setId] = useState(() => draftString(draft, "id", first.productId) ?? first.productId);
  const [cadence, setCadence] = useCadencePreference();
  const [visits, setVisits] = useState(() =>
    Math.round(draftNumber(draft, "visits", initialVisits, 0, MAX_GP_VISITS)),
  );
  usePersistLiveDraft(draftKey, { id, visits });
  const { openOffer } = useOfferDetail();
  const selected = offers.find((offer) => offer.productId === id) ?? first;
  useEffect(() => {
    onSelectedOffer?.(
      turnId,
      selected.productId === first.productId
        ? null
        : {
            turn: turnId,
            productId: selected.productId,
            provider: selected.provider,
            name: selected.name,
            field: "selected offer",
            fieldKey: "selected-offer",
          },
    );
    return () => onSelectedOffer?.(turnId, null);
  }, [first.productId, onSelectedOffer, selected, turnId]);
  const second = offers.find((offer) => offer.productId !== selected.productId);
  const care = gp && second ? compareGp(selected, second, visits) : null;
  const hasAnnual = offers.every((offer) => offer.annualTotalZar !== undefined);
  const annual = hasAnnual && cadence === "annual";
  const source = productSource(selected.category, selected.productId);
  const rows = OFFER_NUMERIC_ATTRIBUTES.flatMap(({ key, label }) => {
    const value = selected.attributes?.[key];
    if (value === undefined || key === "annualPremiumZar") return [];
    const display = key.endsWith("Zar")
      ? formatZar(value)
      : key.endsWith("Pct")
        ? `${value}%`
        : String(value);
    return [{ label, value: display }];
  });

  return (
    <section aria-label="Compare options" className="space-y-4 text-body">
      {offers.length > 1 && (
        <fieldset className="min-w-0">
          <legend className="mb-2 font-semibold text-ink">Compare options</legend>
          <div
            className={
              offers.length === 2
                ? "grid grid-cols-1 gap-2 min-[360px]:grid-cols-2"
                : "divide-y divide-line border-y border-line"
            }
          >
            {[...offers]
              .sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity))
              .map((offer) => (
                <label
                  key={offer.productId}
                  className={`flex min-h-11 min-w-0 cursor-pointer items-center gap-2 rounded-control px-2.5 py-2 text-ink transition-colors duration-micro ease-ui has-checked:bg-accent-soft has-focus-visible:outline-2 has-focus-visible:outline-accent ${offers.length === 2 ? "border border-line has-checked:border-accent/40" : ""}`}
                >
                  <input
                    type="radio"
                    name={optionGroup}
                    checked={selected.productId === offer.productId}
                    className="size-4 shrink-0 accent-accent-fill"
                    onChange={() => {
                      signal("decision-option-changed");
                      setId(offer.productId);
                    }}
                  />
                  {offers.length > 2 && offer.rank !== undefined && (
                    <span className="text-ink-muted">{offer.rank}.</span>
                  )}
                  <span className="min-w-0 break-words">{offerLabel(offer)}</span>
                </label>
              ))}
          </div>
        </fieldset>
      )}
      <div className="space-y-2" aria-live="polite">
        <h2 className="text-provider font-semibold text-ink">{offerLabel(selected)}</h2>
        <CatchBlock
          variant="inline"
          full
          text={selected.finePrintCatch}
          provider={selected.provider}
          name={selected.name}
        />
        {selected.attributes?.excessZar !== undefined && (
          <p className="font-semibold text-catch">
            {formatZar(selected.attributes.excessZar)} excess per claim
          </p>
        )}
        {hasAnnual && (
          <Segmented
            label="Price period"
            value={cadence}
            onValueChange={setCadence}
            options={[
              { value: "monthly", label: "Monthly" },
              { value: "annual", label: "Annual" },
            ]}
          />
        )}
        <p className="figure text-figure font-semibold tabular-nums text-ink">
          {formatZar(
            annual ? (selected.annualTotalZar ?? selected.monthlyZar) : selected.monthlyZar,
          )}
          <span className="text-footnote font-normal text-ink-muted">
            {" "}
            / {annual ? "year" : "month"}
          </span>
        </p>
        {annual && selected.annualShortfallZar !== undefined ? (
          <p className="text-ink-muted">
            Includes {formatZar(selected.annualShortfallZar)} in expected out-of-pocket care.
          </p>
        ) : !annual ? (
          <p className="text-ink-muted">{priceScopeNote(selected.category).short}</p>
        ) : null}
      </div>
      {pair && second && (
        <OfferPair key={selected.productId} offers={offers} first={selected} expanded />
      )}
      {care && second && (
        <div className="space-y-2 border-t border-line pt-3">
          <Stepper
            label="GP visits per year"
            value={visits}
            min={0}
            max={MAX_GP_VISITS}
            onChange={(next) => {
              if (next !== visits) signal("decision-gp-changed");
              setVisits(next);
            }}
          />
          <p className="text-ink-muted">
            Estimated annual premiums and benchmark GP costs only. Other care is not included.
          </p>
          <p role="status">
            {offerLabel(selected)}: <strong>{formatZar(care.first)}</strong>
            <br />
            {offerLabel(second)}: <strong>{formatZar(care.second)}</strong>
          </p>
        </div>
      )}
      {insurance && !pair && (
        <InlineInsuranceAdjustment key={selected.productId} inputs={insurance} offer={selected} />
      )}
      {loan && (
        <LoanTermPreview key={selected.productId} inputs={loan} offer={selected} turnId={turnId} />
      )}
      {checkBudget && (
        <DecisionBudget monthlyZar={selected.monthlyZar} initial={budget} turnId={turnId} />
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <button
          type="button"
          className={`min-h-11 rounded-control text-callout font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${loan ? "text-accent" : "bg-accent-fill px-4 text-on-accent"}`}
          onClick={(event) =>
            openOffer({
              ...selected,
              source,
              rows,
              messageId: turnId,
              sharedMorph: false,
              instant: event.detail === 0,
            })
          }
        >
          {loan ? "Review original offer" : "Review selected offer"}
        </button>
        <button
          type="button"
          className="min-h-11 rounded-xs text-callout font-medium text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          onClick={() =>
            replyToOffer(selected, "selected offer", undefined, turnId, "selected-offer")
          }
        >
          {loan ? "Ask about original offer" : "Ask about this offer"}
        </button>
      </div>
    </section>
  );
}
