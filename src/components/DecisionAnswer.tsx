"use client";

import { CaretDown } from "@phosphor-icons/react";
import { ProviderTile } from "./ui/ProviderMark";
import { Figure } from "./ui/Figure";
import { WhyThisPrice } from "./RateCardNote";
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

  const ordered = [...offers].sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity));
  function choose(productId: string) {
    signal("decision-option-changed");
    setId(productId);
  }
  const excess = selected.attributes?.excessZar;
  const includesExcess =
    excess !== undefined &&
    selected.finePrintCatch
      .match(/excess(?: of)? R[\d\s]+(?:\.\d+)?/i)?.[0]
      .replace(/^excess(?: of)? /i, "")
      .replace(/\s/g, "") === formatZar(excess).replace(/\s/g, "");

  return (
    <section
      data-surface="reply"
      aria-label="Compare options"
      className="flex w-full max-w-[34rem] flex-col gap-3 rounded-card border border-line/80 bg-shell p-4 text-body"
    >
      {offers.length > 2 ? (
        <div className="-my-2 flex flex-wrap items-center justify-between gap-x-2">
          <span className="text-caption text-ink-subtle">{offers.length} options</span>
          <label className="relative flex min-h-11 items-center gap-1 rounded-control font-medium text-accent focus-within:outline-2">
            Change offer <CaretDown aria-hidden weight="bold" />
            <select
              aria-label="Change offer"
              className="absolute inset-0 w-full cursor-pointer opacity-0"
              value={selected.productId}
              onChange={(event) => choose(event.target.value)}
            >
              {ordered.map((offer) => (
                <option key={offer.productId} value={offer.productId}>
                  {offerLabel(offer)}
                </option>
              ))}
            </select>
          </label>
        </div>
      ) : (
        offers.length === 2 && (
          <fieldset className="min-w-0">
            <legend className="sr-only">Compare options</legend>
            <div className="grid gap-1 rounded-input bg-inset p-1 min-[360px]:grid-cols-2">
              {ordered.map((offer) => (
                <label
                  key={offer.productId}
                  className="flex min-h-11 min-w-0 cursor-pointer items-center gap-2 rounded-control px-2 py-2 text-ink has-checked:bg-shell has-focus-visible:outline-2 has-focus-visible:outline-accent"
                >
                  <input
                    type="radio"
                    name={optionGroup}
                    checked={selected.productId === offer.productId}
                    className="size-4 shrink-0 accent-accent-fill"
                    onChange={() => choose(offer.productId)}
                  />
                  <span className="min-w-0 break-words">{offerLabel(offer)}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )
      )}
      <div className="space-y-3" aria-live="polite">
        <div key={selected.productId} className="flex items-center gap-3">
          <ProviderTile name={selected.provider} size="md" />
          <div className="min-w-0 break-words">
            <h2 aria-label={offerLabel(selected)} className="text-provider font-semibold text-ink">
              {selected.provider}
            </h2>
            <p className="text-callout text-ink-muted">{selected.name}</p>
          </div>
        </div>
        <div className="rounded-input bg-catch-soft/60 px-3 py-2.5">
          <CatchBlock
            variant="inline"
            full
            text={selected.finePrintCatch}
            provider={selected.provider}
            name={selected.name}
          />
          {excess !== undefined && !includesExcess && (
            <p className="font-semibold text-catch">{formatZar(excess)} excess per claim</p>
          )}
        </div>
        <div className="flex flex-wrap items-baseline gap-x-2" data-inline-figure>
          <Figure
            size="figure"
            value={formatZar(
              annual ? (selected.annualTotalZar ?? selected.monthlyZar) : selected.monthlyZar,
            )}
          />
          <span className="text-footnote font-normal text-ink-muted">
            {" "}
            / {annual ? "year" : "month"}
          </span>
        </div>
        {annual && selected.annualShortfallZar !== undefined ? (
          <p className="text-ink-muted">
            Includes {formatZar(selected.annualShortfallZar)} in expected out-of-pocket care.
          </p>
        ) : !annual ? (
          <p className="-mt-2 text-callout text-ink-muted">
            {priceScopeNote(selected.category).short}
          </p>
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
      <div className="flex flex-col items-center gap-1">
        <button
          type="button"
          data-primary-action=""
          className="min-h-12 w-full bg-accent-fill px-4 text-callout font-semibold text-on-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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
          {loan || insurance ? "Review original offer" : "Review selected offer"}
        </button>
        <button
          type="button"
          className="min-h-11 rounded-xs text-callout font-medium text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          onClick={() =>
            replyToOffer(selected, "selected offer", undefined, turnId, "selected-offer")
          }
        >
          {loan || insurance ? "Ask about original offer" : "Ask about this offer"}
        </button>
      </div>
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
      <WhyThisPrice
        offer={selected}
        productId={selected.productId}
        className="border-t border-line"
      />
    </section>
  );
}
