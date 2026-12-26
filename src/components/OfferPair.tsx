"use client";

import { useGpSession } from "./GpSession";
import { PlanPicker } from "./PlanPicker";
import { useId, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Copy, Scales, ArrowUpRight, CaretDown, WarningCircle } from "@phosphor-icons/react";
import { useAppReducedMotion } from "@/components/motion/primitives";
import type { InlineOffer } from "@/lib/inline-result";
import { productLabel, productSource } from "@/lib/categories";
import { OFFER_NUMERIC_ATTRIBUTES } from "@/lib/verify/fields";
import { splitCatch } from "@/lib/catch-preview";
import { formatZar } from "@/lib/engine/money";
import { duration, ease, press, spring } from "@/lib/motion";
import { dispatchFillIntent } from "@/lib/refine-event";
import { Textarea } from "./ui/Textarea";

const nameOf = (offer: InlineOffer) => offer.provider + ", " + offer.name;
const amount = (value?: number) => (value == null ? "Unavailable" : formatZar(value));
const PHONE_QUERY = "(max-width: 40rem)";
const subscribePhone = (onChange: () => void) => {
  const query = window.matchMedia(PHONE_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};
const getPhone = () => window.matchMedia(PHONE_QUERY).matches;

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
  const [full, setFull] = useState(false);
  // Side by side starts on differences on phones; Show all reveals matching rows.
  const phone = useSyncExternalStore(subscribePhone, getPhone, () => false);
  const [differentChoice, setDifferentChoice] = useState<boolean | null>(null);
  const different = differentChoice ?? phone;
  const [copy, setCopy] = useState<"idle" | "done" | "manual">("idle");
  const [left, right] = ids.map((key) => choices.find((o) => o.productId === key));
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
        className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-line bg-shell px-4 text-callout font-semibold text-ink transition-colors duration-micro ease-ui active:bg-inset [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        onClick={(event) => {
          const trigger = event.currentTarget;
          setOpen(!open);
          if (!open) requestAnimationFrame(() => trigger.scrollIntoView?.({ block: "start" }));
        }}
      >
        <Scales aria-hidden className="size-4.5 text-ink-muted" />
        {open ? "Close comparison" : "Side by side"}
      </motion.button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.section
            id={id}
            aria-label="Compare two offers"
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 4 }}
            transition={{ duration: duration.short, ease: ease.out }}
            className="pair-view w-full min-w-0 border-t border-line pb-2"
          >
            <div className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-10 grid grid-cols-2 gap-2 border-b border-line/70 bg-shell py-2 sm:top-[calc(4rem+env(safe-area-inset-top))]">
              {pair.map((offer, index) => (
                <PlanPicker
                  key={index}
                  compact
                  label={index ? "Second offer" : "First offer"}
                  offers={choices}
                  selected={offer}
                  exclude={pair[1 - index].productId}
                  choose={(id) => {
                    const next: [string, string] = ids.map((old, i) =>
                      i === index ? id : old,
                    ) as [string, string];
                    if (session) session.setPair(next);
                    else setLocalIds(next);
                    setFull(false);
                    setCopy("idle");
                  }}
                />
              ))}
            </div>
            <button
              type="button"
              aria-pressed={!different}
              onClick={() => setDifferentChoice(different)}
              className="inline-flex min-h-11 items-center rounded-full px-2 text-body font-semibold text-ink-muted transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Show all
            </button>
            <dl className="divide-y divide-line">
              {rows
                .filter((row) => row.catch || !different || row.values[0] !== row.values[1])
                .map((row) => (
                  <div key={row.title} className="py-3">
                    <dt
                      className={
                        row.catch
                          ? "mb-2 flex items-center gap-1.5 text-subhead font-semibold text-catch"
                          : "mb-1 text-footnote font-semibold text-secondary-label"
                      }
                    >
                      {row.catch && <WarningCircle aria-hidden className="size-4" weight="fill" />}
                      {row.title}
                    </dt>
                    <dd
                      className={
                        row.catch
                          ? "pair-conditions grid gap-2"
                          : "pair-figures grid grid-cols-2 gap-2"
                      }
                    >
                      {row.values.map((value, i) => (
                        <span
                          key={i}
                          className={
                            "min-w-0 wrap-anywhere tabular-nums text-ink " +
                            (row.catch ? "text-callout" : "figure text-figure-row font-semibold")
                          }
                        >
                          <span
                            className={
                              row.catch ? "pair-name block font-semibold text-ink-muted" : "sr-only"
                            }
                          >
                            {row.catch && left.provider !== right.provider
                              ? pair[i].provider
                              : nameOf(pair[i])}{" "}
                          </span>
                          {row.catch && !full ? splitCatch(value, 85).lead : value}
                        </span>
                      ))}
                    </dd>
                    {row.catch && row.values.some((v) => splitCatch(v, 85).rest) && (
                      <button
                        type="button"
                        aria-expanded={full}
                        className="mt-1 inline-flex min-h-11 items-center gap-1 text-callout font-semibold text-ink-muted"
                        onClick={() => setFull(!full)}
                      >
                        {full ? "Show less" : "Read all conditions"}{" "}
                        <CaretDown aria-hidden className={full ? "rotate-180" : ""} />
                      </button>
                    )}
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
                className="inline-flex min-h-12 grow items-center justify-center gap-2 rounded-full bg-accent-fill px-4 text-body font-semibold text-on-accent transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-accent-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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
                <span role="status">
                  {copy === "done" ? "Summary copied" : "Copy full summary"}
                </span>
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
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
}
