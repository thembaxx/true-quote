"use client";

import { CaretDown } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { QuoteLead } from "./QuoteLead";
import { Figure } from "./ui/Figure";
import { WhyThisPrice } from "./RateCardNote";
import dynamic from "next/dynamic";
import { useEffect, useState, useId } from "react";
import { OfferName } from "./ui/OfferName";

import { DecisionBudget } from "@/components/DecisionBudget";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { useOfferDetail } from "@/components/offer-detail-context";
import { Segmented } from "@/components/ui/Segmented";
import { Disclosure } from "@/components/ui/Accordion";
import { useGpSession } from "./GpSession";
import { InlineGpAdjustment } from "./InlineGpAdjustment";
import { productSource } from "@/lib/categories";
import { MAX_GP_VISITS } from "@/lib/engine/explore";
import { formatZar } from "@/lib/engine/money";
import type { InlineOffer } from "@/lib/inline-result";
import { cardEntranceAnimate, cardEntranceInitial, cardEntranceTransition } from "@/lib/motion";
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
import type { AnnualRerunInputs, AnnualRerunRequest } from "@/lib/annual-handoff";

const InlineInsuranceAdjustment = dynamic(() =>
  import("./inline/InlineInsuranceAdjustment").then((module) => module.InlineInsuranceAdjustment),
);
const LoanTermPreview = dynamic(
  () => import("./live/LoanTermPreview").then((module) => module.LoanTermPreview),
  { loading: () => <p role="status">Loading repayment controls…</p> },
);

function offerLabel(offer: InlineOffer) {
  return `${offer.provider}, ${offer.name}`;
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
  adaptiveGp,
  annual: annualInputs,
  onAnnualRequest,
  compact = false,
  comparing = false,
  onCompare,
  compareControlsId,
}: {
  offers: InlineOffer[];
  first: InlineOffer;
  turnId: string;
  gp: boolean;
  initialVisits?: number;
  pair?: boolean;
  /** The adaptive GP view is active; off keeps the original inline answer. */
  adaptiveGp?: boolean;
  insurance?: Extract<import("@/lib/inline-result").InlineAdjustmentContext, { kind: "insurance" }>;
  loan?: { principalZar: number; termMonths: number };
  budget?: number;
  checkBudget?: boolean;
  onSelectedOffer?: (turnId: string, target: ReplyTarget | null) => void;
  annual?: AnnualRerunInputs;
  onAnnualRequest?: (request: AnnualRerunRequest) => boolean;
  /** The medical answer: plan, catch, price, one line and two closed disclosures. */
  compact?: boolean;
  comparing?: boolean;
  onCompare?: () => void;
  compareControlsId?: string;
}) {
  const reduce = useAppReducedMotion();
  const optionGroup = useId();
  const askDescription = useId();
  const draftKey = liveDraftKey(turnId, "decision-option");
  const draft = useScenarioDraft(draftKey);
  const session = useGpSession();
  const [localId, setId] = useState(
    () => draftString(draft, "id", first.productId) ?? first.productId,
  );
  const id = session?.ids[0] || localId;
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

  const hasAnnual = offers.every((offer) => offer.annualTotalZar !== undefined);
  const annual = hasAnnual && cadence === "annual";
  const source = productSource(selected.category, selected.productId);
  const rows = OFFER_NUMERIC_ATTRIBUTES.flatMap(({ key, label }) => {
    const value = selected.attributes?.[key];
    if (value === undefined || key === "annualPremiumZar") return [];
    // The generic impact repeats a named cost on some rate-table rows.
    if (
      key === "impactZar" &&
      [
        "initiationFeeZar",
        "lateJoinerPenaltyZar",
        "excessZar",
        "gpCopayZar",
        "admissionCopayZar",
      ].some((field) => selected.attributes?.[field] === value)
    )
      return [];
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
    if (session)
      session.setPair([productId, productId === session.ids[1] ? session.ids[0] : session.ids[1]]);
    setId(productId);
  }

  if (compact) {
    const best = offers.find((offer) => offer.productId === first.productId) ?? first;
    const second = offers.find((offer) => offer.productId !== best.productId);
    const highest = Math.max(...offers.map((offer) => offer.monthlyZar));
    return (
      <motion.section
        data-surface="reply"
        data-entrance-delay={0}
        aria-label="Medical aid answer"
        initial={cardEntranceInitial(reduce)}
        animate={cardEntranceAnimate(reduce)}
        transition={cardEntranceTransition(0, reduce)}
        className="flex w-full flex-col gap-4 text-body"
      >
        <QuoteLead offer={best} heading={offerLabel(best)} />
        <div className="flex flex-col gap-1" data-inline-figure>
          <div className="flex flex-wrap items-baseline gap-2">
            <Figure size="figure" value={formatZar(best.monthlyZar)} />
            <span className="text-subhead text-secondary-label">a month</span>
          </div>
          {offers.length > 1 && (
            <p className="max-w-prose text-pretty text-body text-secondary-label">
              Lowest of {offers.length} plans. The highest is {formatZar(highest)} a month.
            </p>
          )}
        </div>
        {onCompare && offers.length > 1 && (
          <button
            type="button"
            data-primary-action=""
            data-compare-plans=""
            aria-expanded={comparing}
            aria-controls={comparing ? compareControlsId : undefined}
            onClick={onCompare}
            className="min-h-12 w-full rounded-full bg-accent-fill px-4 text-center text-body font-semibold text-on-accent transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-accent-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {comparing ? "Hide comparison" : `Compare ${offers.length} plans`}
          </button>
        )}
        {second && (
          <Disclosure
            label="Estimate a year of costs"
            className="border-t border-line"
            triggerClassName="py-3 text-headline text-ink"
            contentClassName="pb-2"
          >
            <InlineGpAdjustment
              best={best}
              offers={offers}
              initial={visits}
              recorded={initialVisits}
              turnId={turnId}
              adaptive
              annual={annualInputs}
              onAnnualRequest={onAnnualRequest}
            />
          </Disclosure>
        )}
      </motion.section>
    );
  }

  return (
    <motion.section
      data-surface="reply"
      data-entrance-delay={0}
      aria-label="Compare options"
      initial={cardEntranceInitial(reduce)}
      animate={cardEntranceAnimate(reduce)}
      transition={cardEntranceTransition(0, reduce)}
      className="flex w-full flex-col gap-3 text-body [&>:not([data-why-price])]:max-w-[34rem]"
    >
      {offers.length === 2 && (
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
                  className="size-4 shrink-0 accent-ink"
                  aria-label={offerLabel(offer)}
                  onChange={() => choose(offer.productId)}
                />
                <span className="min-w-0 break-words">
                  <OfferName provider={offer.provider} name={offer.name} />
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <div className="space-y-3" aria-live="polite">
        <QuoteLead offer={selected} heading={offerLabel(selected)}>
          {offers.length > 2 && (
            <label className="relative inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1 rounded-full bg-inset px-3 text-footnote font-semibold text-ink focus-within:outline-2 focus-within:outline-accent">
              {offers.length} offers <CaretDown className="size-3.5" aria-hidden weight="bold" />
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
          )}
        </QuoteLead>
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
      {gp && second && (
        <InlineGpAdjustment
          best={selected}
          offers={offers}
          initial={visits}
          recorded={initialVisits}
          turnId={turnId}
          adaptive={adaptiveGp}
          annual={annualInputs}
          onAnnualRequest={onAnnualRequest}
          onVisitsChange={(next) => {
            if (next !== visits) signal("decision-gp-changed");
            setVisits(next);
          }}
        />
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
      <div className="flex flex-col items-center">
        <button
          type="button"
          data-primary-action=""
          className="min-h-12 w-full bg-accent-fill px-4 text-center text-callout font-semibold text-on-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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
          {loan || insurance ? "View original offer" : "View offer details"}
        </button>
        <div className="quote-actions">
          {!pair && second && (
            <OfferPair key={selected.productId} offers={offers} first={selected} />
          )}
          <button
            type="button"
            aria-describedby={askDescription}
            className="min-h-11 rounded-xs text-callout font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            onClick={() =>
              replyToOffer(selected, "selected offer", undefined, turnId, "selected-offer")
            }
          >
            Ask about it
          </button>
          <span id={askDescription} hidden>
            {loan || insurance ? "Original offer, " : ""}
            {offerLabel(selected)}
          </span>
        </div>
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
    </motion.section>
  );
}
