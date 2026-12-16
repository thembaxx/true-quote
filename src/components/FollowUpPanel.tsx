"use client";
import { useState } from "react";
import type { Focus } from "@/lib/presentation";
import type { InlineOffer } from "@/lib/inline-result";
import type { AssumptionChip } from "@/lib/assumptions";
import { dispatchFillIntent } from "@/lib/refine-event";
import { formatZar } from "@/lib/engine/money";
import { PaymentPreview } from "./PaymentPreview";
import { ScenarioStudio } from "./ScenarioStudio";
import { Benefits, Switching } from "./DecisionLab";
import { RateCardNote } from "./RateCardNote";
export default function FollowUpPanel({
  focus,
  offers,
  scope,
  months,
  chips,
  caveats,
}: {
  focus: Focus;
  offers: InlineOffer[];
  scope?: string;
  months?: number;
  chips: AssumptionChip[];
  caveats: string[];
}) {
  const [index, pick] = useState(() =>
    Math.max(
      0,
      offers.findIndex((o) => o.productId === focus.product),
    ),
  );
  const current = offers[index] ?? offers[0];
  const label = (o: InlineOffer) => o.provider + " · " + o.name;
  const button = "min-h-11 text-left font-medium text-accent";
  if (focus.panel === "studio") return <ScenarioStudio expanded offers={offers} scope={scope} />;
  if (focus.panel === "inputs")
    return (
      <div className="space-y-2">
        <strong>Inputs used for this answer</strong>
        <p>
          These details come from the pricing calculation. Income and dates of birth are hidden.
        </p>
        {chips.length ? (
          <ul className="divide-y divide-line">
            {chips.map((c) => (
              <li className="flex flex-wrap items-center justify-between gap-2" key={c.key}>
                <span>{c.label}</span>
                <button
                  type="button"
                  className={button}
                  onClick={() =>
                    dispatchFillIntent("Recheck this comparison with " + c.label + ".", true)
                  }
                >
                  Edit in draft
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p>No shareable inputs are available. Review your original question below.</p>
        )}
        {caveats.map((c, i) => (
          <p key={i} className="text-catch">
            {c}
          </p>
        ))}
      </div>
    );
  if (focus.panel === "risks")
    return (
      <div className="space-y-3">
        <strong>Restrictions to check first</strong>
        {offers.map((o) => (
          <section key={o.productId} className="border-t border-line pt-2">
            <strong>{label(o)}</strong>
            <p className="text-catch">{o.finePrintCatch}</p>
            <RateCardNote productId={o.productId} />
          </section>
        ))}
        <p>
          These are the recorded restrictions. Request the full exclusions and fees from each
          provider.
        </p>
        <button
          type="button"
          className={button}
          onClick={() => dispatchFillIntent("Help me decide", true)}
        >
          Check how these affect my choice
        </button>
      </div>
    );
  if (focus.panel === "benefits")
    return current.category === "medical" ? (
      <Benefits offers={offers} expanded />
    ) : (
      <p>Compare medical plans first to check their benefit shares.</p>
    );
  return (
    <section className="space-y-3">
      <label className="block">
        Offer to explore
        <select
          className="block min-h-11 w-full rounded-input border border-line-strong bg-shell px-2"
          value={index}
          onChange={(e) => pick(Number(e.target.value))}
        >
          {offers.map((o, i) => (
            <option key={o.productId} value={i}>
              {label(o)}
            </option>
          ))}
        </select>
      </label>
      <p className="text-catch">{current.finePrintCatch}</p>
      <strong>{formatZar(current.monthlyZar)} per month</strong>
      {focus.panel === "switching" ? (
        current.category === "credit" ? (
          <p>
            Ask for a settlement quotation before comparing replacement credit. This payment alone
            cannot establish a saving.
          </p>
        ) : (
          <Switching key={current.productId} offer={current} expanded />
        )
      ) : (
        <PaymentPreview key={current.productId} offer={current} months={months} expanded />
      )}
      <RateCardNote productId={current.productId} />
    </section>
  );
}
