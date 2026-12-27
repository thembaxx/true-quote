"use client";

import { useGpSession } from "./GpSession";
import { PlanPicker } from "./PlanPicker";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { Copy } from "@phosphor-icons/react/dist/csr/Copy";
import { Scales } from "@phosphor-icons/react/dist/csr/Scales";
import { ArrowUpRight } from "@phosphor-icons/react/dist/csr/ArrowUpRight";
import { WarningCircle } from "@phosphor-icons/react/dist/csr/WarningCircle";
import { useAppReducedMotion } from "@/components/motion/primitives";
import type { InlineOffer } from "@/lib/inline-result";
import { productLabel, productSource } from "@/lib/categories";
import { OFFER_NUMERIC_ATTRIBUTES } from "@/lib/verify/fields";
import { formatZar } from "@/lib/engine/money";
import { press, spring } from "@/lib/motion";
import { dispatchFillIntent } from "@/lib/refine-event";
import { Checkbox } from "./ui/Checkbox";
import { Textarea } from "./ui/Textarea";

const nameOf = (offer: InlineOffer) => offer.provider + ", " + offer.name;
const amount = (value?: number) => (value == null ? "Unavailable" : formatZar(value));

export function OfferPair({
  offers,
  first,
  expanded = false,
}: {
  offers: InlineOffer[];
  first: InlineOffer;
  expanded?: boolean;
}) {
  const id = useId();
  const reduce = useAppReducedMotion();
  const [open, setOpen] = useState(expanded);
  const label = productLabel(first.category, first.productId);
  const choices = offers.filter((o) => productLabel(o.category, o.productId) === label);
  const session = useGpSession();
  const [localIds, setLocalIds] = useState([
    first.productId,
    choices.find((o) => o.productId !== first.productId)?.productId,
  ]);
  const ids = session?.ids ?? localIds;
  const [different, setDifferent] = useState(true);
  const [copy, setCopy] = useState<"idle" | "done" | "manual">("idle");
  const [left, right] = ids.map((key) => choices.find((o) => o.productId === key));
  // Swapping a plan can change the length of its conditions and remove
  // equal rows. Anchor the first surviving visible figure, never the sheet.
  const header = useRef<HTMLDivElement>(null);
  const figures = useRef<HTMLDListElement>(null);
  const anchors = useRef<Map<string, number> | null>(null);
  function rememberRows() {
    if (!figures.current || !header.current) return;
    const { top, bottom: edge } = header.current.getBoundingClientRect();
    if (top > parseFloat(getComputedStyle(header.current).top) + 1) return;
    const positions = new Map<string, number>();
    for (const row of figures.current.querySelectorAll<HTMLElement>("[data-pair-row]")) {
      const { top } = row.getBoundingClientRect();
      if (top >= window.innerHeight) break;
      if (top >= edge) positions.set(row.dataset.pairRow!, top);
    }
    anchors.current = positions;
  }
  useLayoutEffect(() => {
    const previous = anchors.current;
    anchors.current = null;
    if (!previous?.size || !figures.current) return;
    for (const row of figures.current.querySelectorAll<HTMLElement>("[data-pair-row]")) {
      const top = previous.get(row.dataset.pairRow!);
      if (top === undefined) continue;
      const delta = row.getBoundingClientRect().top - top;
      if (Math.abs(delta) > 1) window.scrollBy({ top: delta, behavior: "instant" });
      break;
    }
  }, [left?.productId, right?.productId]);
  if (!left || !right || left === right) return null;
  const pair = [left, right];
  const attributes = OFFER_NUMERIC_ATTRIBUTES.filter(
    ({ key }) =>
      key !== "impactZar" && !(key === "annualPremiumZar" && first.category === "medical"),
  ).map(({ key, label }) => ({
    upfront: key === "excessZar" || key === "initiationFeeZar",
    title: label,
    values: pair.map((o) => {
      const value = o.attributes?.[key];
      if (value === undefined) return "Unavailable";
      if (key.endsWith("Zar")) return formatZar(value);
      return key.endsWith("Pct") ? value + "%" : String(value);
    }),
  }));
  const fields: { title: string; values: string[]; catch?: boolean }[] = [
    {
      title: "What to watch for",
      values: pair.map((o) => o.finePrintCatch || "Check the provider’s terms"),
      catch: true,
    },
    ...attributes.filter((row) => row.upfront),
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
    ...attributes.filter((row) => !row.upfront),
  ];
  const rows = fields.filter(
    (row) => row.catch || row.values.some((value) => value !== "Unavailable"),
  );
  const summary = [
    "QuoteDesk, " + label,
    ...pair.map((offer, i) =>
      [nameOf(offer), ...rows.map((row) => row.title + ", " + row.values[i])].join("\n"),
    ),
    "Source, " + productSource(first.category, first.productId),
    "Indicative amounts. Check current terms with the provider.",
  ].join("\n\n");
  return (
    <>
      <motion.button
        type="button"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        data-secondary-action=""
        whileTap={reduce ? undefined : press}
        transition={spring.snappy}
        className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-line bg-shell px-4 text-callout font-medium text-ink transition-colors duration-micro ease-ui active:bg-inset [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        onClick={(event) => {
          const trigger = event.currentTarget;
          setOpen(!open);
          if (!open)
            requestAnimationFrame(() =>
              trigger.scrollIntoView?.({ block: "start", behavior: reduce ? "instant" : "smooth" }),
            );
        }}
      >
        <Scales aria-hidden className="size-4.5 text-ink-muted" />
        {open ? "Close comparison" : "Side by side"}
      </motion.button>

      {open && (
        <section
          id={id}
          aria-label="Compare two offers"
          className="pair-view w-full min-w-0 border-t border-line pb-2"
        >
          <div
            ref={header}
            className="sticky top-[calc(4rem+env(safe-area-inset-top))] z-10 grid grid-cols-2 gap-2 border-b border-line/70 bg-shell pb-2 pt-4"
          >
            {pair.map((offer, index) => (
              <PlanPicker
                key={index}
                compact
                label={index ? "Second offer" : "First offer"}
                offers={choices}
                selected={offer}
                exclude={pair[1 - index].productId}
                choose={(id) => {
                  rememberRows();
                  const next: [string, string] = ids.map((old, i) => (i === index ? id : old)) as [
                    string,
                    string,
                  ];
                  if (session) session.setPair(next);
                  else setLocalIds(next);
                  setCopy("idle");
                }}
              />
            ))}
          </div>
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-callout font-medium text-ink-muted">
            <Checkbox checked={!different} onCheckedChange={(checked) => setDifferent(!checked)} />
            Show all terms
          </label>
          <dl ref={figures} className="divide-y divide-line">
            {rows
              .filter((row) => row.catch || !different || row.values[0] !== row.values[1])
              .map((row) => (
                <div
                  key={row.title}
                  data-pair-row={row.catch ? undefined : row.title}
                  className={row.catch ? "rounded-card bg-catch-soft px-4 py-3 text-catch" : "py-3"}
                >
                  <dt
                    className={
                      row.catch
                        ? "mb-2 flex items-center gap-1.5 text-callout font-semibold"
                        : "mb-1 text-caption font-medium text-ink-muted"
                    }
                  >
                    {row.catch && <WarningCircle aria-hidden className="size-4" weight="fill" />}
                    {row.title}
                  </dt>
                  <dd
                    className={
                      row.catch
                        ? "pair-conditions grid gap-3"
                        : "pair-figures grid grid-cols-2 gap-2"
                    }
                  >
                    {row.values.map((value, i) => (
                      <span
                        key={pair[i].productId}
                        className={
                          "min-w-0 wrap-anywhere tabular-nums text-ink " +
                          (row.catch ? "text-callout" : "figure text-figure-row font-semibold")
                        }
                      >
                        <span
                          className={
                            row.catch ? "pair-name block font-semibold text-catch" : "sr-only"
                          }
                        >
                          {row.catch && left.provider !== right.provider
                            ? pair[i].provider
                            : nameOf(pair[i])}{" "}
                        </span>
                        {value}
                      </span>
                    ))}
                  </dd>
                </div>
              ))}
          </dl>
          {different && rows.every((row) => row.catch || row.values[0] === row.values[1]) && (
            <p className="py-3 text-body">The amounts shown are the same.</p>
          )}
          <p className="border-t border-line py-3 text-caption text-ink-muted">
            Indicative amounts from the {productSource(first.category, first.productId)}. Check
            current terms with the provider.
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <motion.button
              type="button"
              whileTap={reduce ? undefined : press}
              transition={spring.snappy}
              className="inline-flex min-h-12 grow items-center justify-center gap-2 rounded-full bg-accent-fill px-4 text-callout font-semibold text-on-accent shadow-[inset_0_1px_0_rgb(255_255_255_/_0.14)] transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-accent-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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
            </motion.button>
            <motion.button
              type="button"
              aria-label={copy === "done" ? "Summary copied" : "Copy full summary"}
              whileTap={reduce ? undefined : press}
              transition={spring.snappy}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-3 text-callout text-ink-muted transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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
            </motion.button>
          </div>
          {copy === "manual" && (
            <Textarea
              readOnly
              aria-label="Select and copy summary"
              className="mt-3 border-0 bg-shell p-3 text-body"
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
