"use client";
import { useEffect, useMemo, useId, useRef, useState } from "react";
import type { UIMessage } from "ai";
import { ReadAloud } from "./Voice";
import { replySpeech, spokenText } from "@/lib/speech";
import type { Focus } from "@/lib/presentation";
import { evidenceFor } from "@/lib/focused-evidence";
import type { InlineOffer } from "@/lib/inline-result";
import { OFFER_NUMERIC_ATTRIBUTES } from "@/lib/verify/fields";
import { formatZar } from "@/lib/engine/money";
import { compareTurnSummaries } from "@/lib/turn-summary";
import { RateCardNote } from "./RateCardNote";
import { keepMoneyTogether } from "@/lib/keep-money";
import { ArrowUp } from "@phosphor-icons/react/dist/csr/ArrowUp";
import { PlanPicker } from "./PlanPicker";
import { OfferPair } from "./OfferPair";
import dynamic from "next/dynamic";
const FollowUpPanel = dynamic(() => import("./FollowUpPanel"), {
  loading: () => <p role="status">Opening local comparison…</p>,
});
const DecisionLab = dynamic(() => import("./DecisionLab").then((m) => m.DecisionLab));
import { GpComparison, Limits } from "./DecisionTools";
import { Disclosure } from "./ui/Accordion";

const explanations: Record<string, string> = {
  annualTotalZar:
    "This is the estimated annual total for the assumptions in your original comparison.",
  annualShortfallZar:
    "This estimate covers the out-of-pocket amounts included in the comparison. Other expenses can still apply.",
  monthlyZar:
    "This is the monthly amount in the comparison. Check separate charges before budgeting.",
  excessZar: "The excess is the part of a claim you pay yourself. Ask which claims trigger it.",
  initiationFeeZar:
    "This is a once-off fee for opening the loan. Confirm how it will be collected.",
  monthlyServiceFeeZar: "A monthly charge for servicing the account.",
  monthlyCreditLifeZar: "The monthly cost of credit life cover. Check the policy exclusions.",
  monthlyFeeZar: "The account fee applies each month.",
  annualRatePct: "This is the annual interest rate used in the comparison.",
};
const name = (o: InlineOffer) => o.provider + ", " + o.name;
const action =
  "inline-flex min-h-11 items-center rounded-control text-left font-medium text-accent underline-offset-4 transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
function figure(o: InlineOffer, key: string) {
  if (key === "catch") return o.finePrintCatch;
  const n =
    key === "monthlyZar"
      ? o.monthlyZar
      : key === "annualShortfallZar"
        ? o.annualShortfallZar
        : key === "annualTotalZar"
          ? o.annualTotalZar
          : key === "annualPremiumZar"
            ? o.annualPremiumZar
            : o.attributes?.[key];
  if (n === undefined) return null;
  return key.endsWith("Zar") ? formatZar(n) : key.endsWith("Pct") ? n + "%" : String(n);
}
function chargeDetails(focus: Focus, offer: InlineOffer) {
  const raw = focus.field ?? "";
  const field = typeof raw === "string" ? raw.toLowerCase() : "";
  const attr = OFFER_NUMERIC_ATTRIBUTES.find(
    (a) => a.key === raw || a.label.toLowerCase() === field,
  );
  const key =
    attr?.key ??
    (
      {
        "the catch": "catch",
        catch: "catch",
        "monthly cost": "monthlyZar",
        monthlyzar: "monthlyZar",
        annualtotalzar: "annualTotalZar",
        annualshortfallzar: "annualShortfallZar",
        annualpremiumzar: "annualPremiumZar",
        "annual premiums": "annualPremiumZar",
        "expected out-of-pocket": "annualShortfallZar",
      } as Record<string, string>
    )[field];
  const value = typeof key === "string" ? figure(offer, key) : null;
  const label =
    attr?.label ??
    (key === "monthlyZar"
      ? "Monthly cost"
      : key === "annualTotalZar"
        ? "Estimated annual total"
        : key === "annualShortfallZar"
          ? "Expected annual out-of-pocket cost"
          : key === "annualPremiumZar"
            ? "Annual premiums"
            : raw);
  return { key, value, label };
}
function Charge({
  focus,
  offer,
  offers,
}: {
  focus: Focus;
  offer: InlineOffer;
  offers: InlineOffer[];
}) {
  const { key, value, label } = chargeDetails(focus, offer);
  const alternatives = offers.filter((o) => o !== offer);
  return (
    <>
      <h3 className="font-semibold">{name(offer)}</h3>
      <p className="text-catch">{keepMoneyTogether(offer.finePrintCatch)}</p>
      {!value ? (
        <p>I can’t confirm this figure. Check the original terms with the provider.</p>
      ) : (
        <>
          {key !== "catch" && (
            <p>
              {label},{" "}
              <strong className="figure text-figure-row font-semibold tabular-nums">{value}</strong>
            </p>
          )}
          <p>
            {explanations[key] ??
              (key.endsWith("CopayZar")
                ? "A co-payment is your share when the relevant service is used. Confirm the exact circumstances and exceptions."
                : "The table only confirms the terms shown here. Ask the provider about exceptions and when a charge applies.")}
          </p>
          {alternatives.length > 0 && (
            <Disclosure
              label={
                <>Compare {key === "catch" ? "catches" : label.toLowerCase()} across options</>
              }
              triggerClassName={action}
              className="review-disclosure"
              contentClassName="pb-0"
              defaultOpen={focus.compare}
            >
              {alternatives.map((o) => (
                <p className="border-t border-line py-3" key={o.productId}>
                  {name(o)}, {keepMoneyTogether(figure(o, key) ?? "Not listed")}
                </p>
              ))}
            </Disclosure>
          )}
        </>
      )}
      <RateCardNote productId={offer.productId} />
    </>
  );
}
function PickCharge({ offers, focus }: { offers: InlineOffer[]; focus: Focus }) {
  const [product, pick] = useState(offers[0].productId);
  const [field, select] = useState("");
  const offer = offers.find((o) => o.productId === product) ?? offers[0];
  return (
    <>
      <h3 className="font-medium">Which charge do you mean?</h3>
      <PlanPicker
        label="Offer"
        offers={offers}
        selected={offer}
        choose={(id) => {
          pick(id);
          select("");
        }}
      />
      <div className="flex flex-wrap gap-2">
        {[
          { key: "catch", label: "The catch" },
          { key: "monthlyZar", label: "Monthly cost" },
          ...OFFER_NUMERIC_ATTRIBUTES.filter(
            (a) =>
              a.key !== "impactZar" &&
              a.key.endsWith("Zar") &&
              offer.attributes?.[a.key] !== undefined,
          ),
        ].map((a) => (
          <button
            type="button"
            key={a.key}
            aria-pressed={a.key === field}
            className="min-h-11 rounded-control border border-line px-3 transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:border-edge aria-pressed:border-accent/40 aria-pressed:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            onClick={() => select(a.key)}
          >
            {a.label}
          </button>
        ))}
      </div>
      {field && <Charge focus={{ ...focus, product, field }} offer={offer} offers={offers} />}
    </>
  );
}
function Network() {
  const id = useId();
  const [copied, setCopied] = useState(false);
  const question =
    "Is my hospital in the network for this exact plan, and what would I pay if it is outside the network?";
  return (
    <>
      <p>I can’t confirm hospital membership from the rate table. Ask the scheme directly.</p>
      <p id={id}>{question}</p>
      <button
        type="button"
        className={action}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(question);
            setCopied(true);
          } catch {
            window.getSelection()?.selectAllChildren(document.getElementById(id)!);
          }
        }}
      >
        {copied ? "Copied" : "Copy provider question"}
      </button>
    </>
  );
}
export function FocusedAnswer({
  id,
  focus,
  source,
  previous,
  chatId,
}: {
  id?: string;
  focus: Focus;
  source?: UIMessage;
  previous?: UIMessage;
  chatId: string | null;
}) {
  // Bring the new focused answer into view and flash a soft ring that fades
  // away. Reduced motion scrolls instantly and still removes the ring.
  const rootRef = useRef<HTMLElement | null>(null);
  const [gliding, setGliding] = useState(true);
  useEffect(() => {
    const node = rootRef.current;
    if (!node) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    if (typeof node.scrollIntoView === "function") {
      node.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest" });
    }
    const timer = window.setTimeout(() => setGliding(false), reduce ? 600 : 1300);
    return () => window.clearTimeout(timer);
  }, [focus.kind, focus.turn, focus.product, focus.field]);
  const data = useMemo(() => evidenceFor(source), [source]);
  const before = useMemo(
    () => (focus.kind === "change" ? evidenceFor(previous) : null),
    [focus.kind, previous],
  );
  const offers = data?.offers ?? [];
  const first = offers[0];
  const delta = compareTurnSummaries(before?.summary, data?.summary);
  function narration() {
    if (!source || source.id !== focus.turn || !data?.comparable)
      return "I can’t verify comparable offers here. Ask for a fresh comparison of one product.";
    switch (focus.kind) {
      case "charge": {
        if (!focus.product && !focus.field)
          return "Which charge do you mean? Select an offer and a charge.";
        const offer = offers.find((o) => o.productId === focus.product);
        if (!offer) return "This reference is unavailable. Select a charge in the original answer.";
        const { key, value, label } = chargeDetails(focus, offer);
        return spokenText(
          [
            name(offer),
            offer.finePrintCatch,
            !value
              ? "I can’t confirm this figure. Check the original terms with the provider."
              : key === "catch"
                ? ""
                : label + " " + value,
            value && explanations[key],
          ]
            .filter(Boolean)
            .join(". "),
        );
      }
      case "network":
        return first.category === "medical"
          ? "I can’t confirm hospital membership from the rate table. Ask the scheme directly about your hospital and any out of network fees."
          : "Ask for a medical plan comparison to check hospital terms.";
      case "change": {
        const old = before?.summary,
          now = data.summary;
        if (
          !before?.comparable ||
          before.tool !== data.tool ||
          !old ||
          !now ||
          old.cadence !== now.cadence ||
          old.headlineLabel !== now.headlineLabel
        )
          return "I need two verified comparisons on the same basis. Change one detail and compare again.";
        return spokenText(
          [
            now.cheapest?.finePrintCatch ?? now.basis,
            now.headlineLabel,
            now.cadence,
            "Previously " + formatZar(old.headlineZar) + ", now " + formatZar(now.headlineZar),
          ].join(". "),
        );
      }
      case "lowest": {
        const low = Math.min(...offers.map((o) => o.monthlyZar));
        return replySpeech(
          "",
          offers.filter((o) => o.monthlyZar === low),
          ["Other costs can change the order. Lowest monthly amount.", ...data.caveats],
        );
      }
      case "gp":
        return first.category === "medical" && offers.length > 1
          ? "Choose two plans and adjust the number of general practitioner visits to compare costs."
          : "Compare at least two medical plans to explore general practitioner visits.";
      case "budget":
        return "Set your monthly limit to see which offers fit.";
      case "pair":
        return offers.length > 1
          ? replySpeech("", offers.slice(0, 2), data.caveats)
          : "Ask for two offers to compare the terms.";
      case "explore": {
        const position =
          focus.ordinal ??
          (focus.product ? offers.findIndex((o) => o.productId === focus.product) : 0);
        return offers[position]
          ? replySpeech("", [offers[position]], data.caveats)
          : "Select an offer from the original ranking.";
      }
      case "brief":
        return replySpeech("", offers, data.caveats);
    }
  }
  function body() {
    if (!source || source.id !== focus.turn || !data || !data.comparable)
      return (
        <p>I can’t verify comparable offers here. Ask for a fresh comparison of one product.</p>
      );
    switch (focus.kind) {
      case "charge": {
        if (!focus.product && !focus.field) return <PickCharge offers={offers} focus={focus} />;
        const offer = offers.find((o) => o.productId === focus.product);
        return offer ? (
          <Charge focus={focus} offers={offers} offer={offer} />
        ) : (
          <p>This reference is unavailable. Select a charge in the original answer.</p>
        );
      }
      case "explore": {
        if (focus.panel)
          return (
            <FollowUpPanel
              focus={focus}
              offers={offers}
              scope={chatId ? "truequote.canvas." + chatId + "." + focus.turn : undefined}
              months={data.months}
              chips={data.chips}
              caveats={data.caveats}
            />
          );
        const position =
          focus.ordinal ??
          (focus.product ? offers.findIndex((o) => o.productId === focus.product) : 0);
        if (!offers[position])
          return (
            <p>
              That position is missing in the original ranking. Select an offer from the comparison.
            </p>
          );
        return (
          <DecisionLab
            months={data?.months}
            turn={focus.turn}
            offers={offers}
            initial={position}
            scope={chatId ? "truequote.canvas." + chatId + "." + focus.turn : undefined}
          />
        );
      }
      case "gp":
        return first.category === "medical" && offers.length > 1 ? (
          <GpComparison
            offers={offers}
            storageKey={chatId ? "truequote.gp." + chatId + "." + focus.turn : undefined}
          />
        ) : (
          <p>Compare at least two medical plans to explore GP visits.</p>
        );
      case "pair":
        return offers.length > 1 ? (
          <OfferPair expanded offers={offers} first={first} />
        ) : (
          <p>Ask for two offers to compare the terms.</p>
        );
      case "budget":
        return <Limits expanded offers={offers} />;
      case "network":
        return first.category === "medical" ? (
          <Network />
        ) : (
          <p>Ask for a medical plan comparison to check hospital terms.</p>
        );
      case "change": {
        const old = before?.summary,
          now = data.summary;
        if (
          !before?.comparable ||
          before.tool !== data.tool ||
          !old ||
          !now ||
          old.cadence !== now.cadence ||
          old.headlineLabel !== now.headlineLabel
        )
          return (
            <p>
              I need two verified comparisons on the same basis. Change one detail and compare
              again.
            </p>
          );
        return (
          <>
            <p>
              {now.headlineLabel}, {now.cadence}
            </p>
            {data.chips.map((chip) => {
              const prior = before.chips.find((c) => c.key === chip.key);
              return prior && prior.label !== chip.label ? (
                <p key={chip.key}>
                  {prior.label} → {chip.label}
                </p>
              ) : null;
            })}
            <p className="text-catch">{now.cheapest?.finePrintCatch ?? now.basis}</p>
            <p>
              {formatZar(old.headlineZar)} → {formatZar(now.headlineZar)},{" "}
              {delta
                ? formatZar(delta.zar) + (delta.tone === "gain" ? " less" : " more")
                : "Unchanged"}
            </p>
          </>
        );
      }
      case "lowest":
      case "brief": {
        const low = Math.min(...offers.map((o) => o.monthlyZar));
        return (
          <>
            {focus.kind === "lowest" && (
              <p>
                Lowest monthly amount across {offers.length} options. Other costs can change the
                order.
              </p>
            )}
            {offers
              .filter((o) => focus.kind === "brief" || o.monthlyZar === low)
              .map((o) => (
                <section className="space-y-1 border-b border-line py-2" key={o.productId}>
                  <strong>{name(o)}</strong>
                  <p className="text-catch">{keepMoneyTogether(o.finePrintCatch)}</p>
                  <p className="tabular-nums">{formatZar(o.monthlyZar)} a month</p>
                  <RateCardNote productId={o.productId} />
                </section>
              ))}
          </>
        );
      }
    }
  }
  return (
    <section
      ref={rootRef}
      aria-label="Follow-up answer"
      data-focus-glide={gliding ? "on" : "off"}
      className={
        "space-y-3 text-body text-ink break-words " +
        (gliding ? "rounded-card ring-2 ring-accent/25" : "")
      }
    >
      {body()}
      <ReadAloud id={id} text={narration()} />
      {focus.network && data?.comparable && first.category === "medical" && <Network />}
      {data?.comparable && focus.panel !== "inputs" && (
        <Disclosure
          label="Assumptions and exclusions"
          className="space-y-2"
          triggerClassName="py-2 font-medium text-accent"
          contentClassName="pb-0"
        >
          <p className="text-ink-muted">{data.chips.map((c) => c.label).join(", ")}</p>
          {data.caveats.map((item, i) => (
            <p className="text-ink-muted" key={i}>
              {keepMoneyTogether(item)}
            </p>
          ))}
        </Disclosure>
      )}
      {source && (
        <button
          type="button"
          className={action}
          onClick={() => {
            const node = document.getElementById("answer-" + source.id);
            node?.focus({ preventScroll: true });
            node?.scrollIntoView({ block: "start" });
          }}
        >
          Back to original answer
          <ArrowUp aria-hidden className="inline size-4" weight="bold" />
        </button>
      )}
    </section>
  );
}
