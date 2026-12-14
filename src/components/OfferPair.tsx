"use client";

import { useId, useState } from "react";
import { Copy, Scales, ArrowUpRight, CaretDown } from "@phosphor-icons/react";
import type { InlineOffer } from "@/lib/inline-result";
import { productLabel, productSource } from "@/lib/categories";
import { OFFER_NUMERIC_ATTRIBUTES } from "@/lib/verify/fields";
import { splitCatch } from "@/lib/catch-preview";
import { formatZar } from "@/lib/engine/money";
import { dispatchFillIntent } from "@/lib/refine-event";

const nameOf = (offer: InlineOffer) => offer.provider + " · " + offer.name;
const amount = (value?: number) => (value == null ? "Unavailable" : formatZar(value));

export function OfferPair({ offers, first }: { offers: InlineOffer[]; first: InlineOffer }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const label = productLabel(first.category, first.productId);
  const choices = offers.filter((o) => productLabel(o.category, o.productId) === label);
  const [ids, setIds] = useState([
    first.productId,
    choices.find((o) => o.productId !== first.productId)?.productId,
  ]);
  const [full, setFull] = useState(false);
  const [different, setDifferent] = useState(false);
  const [copy, setCopy] = useState<"idle" | "done" | "manual">("idle");
  const [left, right] = ids.map((key) => choices.find((o) => o.productId === key));
  if (!left || !right || left === right) return null;
  const pair = [left, right];
  const fields: { title: string; values: string[]; catch?: boolean }[] = [
    {
      title: "What to watch for",
      values: pair.map((o) => o.finePrintCatch || "Check the provider’s terms"),
      catch: true,
    },
    {
      title: first.category === "credit" ? "Monthly amount" : "Monthly premium",
      values: pair.map((o) => amount(o.monthlyZar)),
    },
    ...(first.category === "medical"
      ? [
          { title: "Annual premiums", values: pair.map((o) => amount(o.annualPremiumZar)) },
          {
            title: "Estimated out-of-pocket costs",
            values: pair.map((o) => amount(o.annualShortfallZar)),
          },
          { title: "Estimated annual cost", values: pair.map((o) => amount(o.annualTotalZar)) },
        ]
      : []),
    ...OFFER_NUMERIC_ATTRIBUTES.filter(
      ({ key }) =>
        key !== "impactZar" && !(key === "annualPremiumZar" && first.category === "medical"),
    ).map(({ key, label }) => ({
      title: label,
      values: pair.map((o) => {
        const value = o.attributes?.[key];
        if (value === undefined) return "Unavailable";
        if (key.endsWith("Zar")) return formatZar(value);
        return key.endsWith("Pct") ? value + "%" : String(value);
      }),
    })),
  ];
  const rows = fields.filter(
    (row) => row.catch || row.values.some((value) => value !== "Unavailable"),
  );
  const summary = [
    "QuoteDesk · " + label,
    ...pair.map((offer, i) =>
      [nameOf(offer), ...rows.map((row) => row.title + " · " + row.values[i])].join("\n"),
    ),
    "Source · " + productSource(first.category, first.productId),
    "Indicative amounts. Check current terms with the provider.",
  ].join("\n\n");
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        className="inline-flex min-h-11 items-center gap-2 rounded-control bg-accent-soft px-4 text-callout font-medium text-accent active:bg-inset"
        onClick={() => setOpen(!open)}
      >
        <Scales aria-hidden className="size-5" />
        {open ? "Close comparison" : "Side by side"}
      </button>
      {open && (
        <section
          id={id}
          aria-label="Compare two offers"
          className="pair-view basis-full min-w-0 py-3"
        >
          <div className="sticky top-[calc(4.25rem+env(safe-area-inset-top))] z-10 grid grid-cols-2 gap-3 bg-page py-2 sm:top-[calc(4.75rem+env(safe-area-inset-top))]">
            {pair.map((offer, index) => (
              <label
                key={index}
                className="min-w-0 rounded-input focus-within:outline-2 focus-within:outline-accent"
              >
                <div className="relative">
                  <span className="flex min-h-12 items-center justify-between gap-1 rounded-input bg-inset px-2 text-callout font-semibold wrap-anywhere">
                    {offer.provider}
                    <CaretDown className="size-4 shrink-0" aria-hidden />
                  </span>
                  <select
                    aria-label={index ? "Second offer" : "First offer"}
                    value={offer.productId}
                    className="absolute inset-0 size-full cursor-pointer opacity-0"
                    onChange={(e) => {
                      setIds(
                        ids.map((key, i) =>
                          i === index
                            ? e.target.value
                            : key === e.target.value
                              ? offer.productId
                              : key,
                        ),
                      );
                      setFull(false);
                      setCopy("idle");
                    }}
                  >
                    {choices.map((o) => (
                      <option key={o.productId} value={o.productId}>
                        {nameOf(o)}
                      </option>
                    ))}
                  </select>
                </div>
                <span className="mt-1 block wrap-anywhere text-footnote text-ink-muted">
                  {offer.name}
                </span>
              </label>
            ))}
          </div>
          <label className="inline-flex min-h-11 items-center gap-2 text-callout">
            <input
              type="checkbox"
              className="size-5 accent-accent"
              checked={different}
              onChange={(e) => setDifferent(e.target.checked)}
            />
            Differences only
          </label>
          <dl className="divide-y divide-line">
            {rows
              .filter((row) => row.catch || !different || row.values[0] !== row.values[1])
              .map((row) => (
                <div
                  key={row.title}
                  className={row.catch ? "rounded-row bg-catch-soft p-3 text-catch" : "py-3"}
                >
                  <dt className="mb-1 text-footnote font-medium">{row.title}</dt>
                  <dd className="grid grid-cols-2 gap-4">
                    {row.values.map((value, i) => (
                      <span
                        key={i}
                        className={
                          "min-w-0 wrap-anywhere tabular-nums text-ink " +
                          (row.catch ? "text-callout" : "text-title-3 font-semibold")
                        }
                      >
                        <span className="sr-only">{nameOf(pair[i])} </span>
                        {row.catch && !full ? splitCatch(value, 85).lead : value}
                      </span>
                    ))}
                  </dd>
                  {row.catch && row.values.some((v) => splitCatch(v, 85).rest) && (
                    <button
                      type="button"
                      aria-expanded={full}
                      className="mt-1 min-h-11 text-callout font-semibold text-accent"
                      onClick={() => setFull(!full)}
                    >
                      {full ? "Show less" : "Read all conditions"}
                    </button>
                  )}
                </div>
              ))}
          </dl>
          {different && rows.every((row) => row.catch || row.values[0] === row.values[1]) && (
            <p className="py-3 text-body">The amounts shown are the same.</p>
          )}
          <p className="my-3 text-footnote text-ink-muted">
            Indicative amounts from the {productSource(first.category, first.productId)}. Check
            current terms with the provider.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="inline-flex min-h-11 items-center gap-2 rounded-control bg-accent-fill px-4 text-callout text-on-accent"
              onClick={() =>
                dispatchFillIntent(
                  "What are the main trade-offs between " +
                    nameOf(left) +
                    " and " +
                    nameOf(right) +
                    "?",
                  true,
                )
              }
            >
              Ask about these two <ArrowUpRight aria-hidden />
            </button>
            <button
              type="button"
              className="inline-flex min-h-11 items-center gap-2 rounded-control bg-inset px-4 text-callout"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(summary);
                  setCopy("done");
                } catch {
                  setCopy("manual");
                }
              }}
            >
              <Copy aria-hidden />
              <span role="status">{copy === "done" ? "Summary copied" : "Copy full summary"}</span>
            </button>
          </div>
          {copy === "manual" && (
            <textarea
              readOnly
              aria-label="Select and copy summary"
              className="mt-3 w-full rounded-input bg-shell p-3 text-body"
              rows={6}
              onFocus={(e) => e.target.select()}
              value={summary}
            />
          )}
        </section>
      )}
    </>
  );
}
