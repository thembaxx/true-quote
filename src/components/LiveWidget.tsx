"use client";
import { useRef, useState } from "react";
import { ArrowsOutSimple, Columns, Rows } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { careEvents } from "@/lib/realtime";
import { comparisonDelta, type Comparison } from "@/lib/voice-thread";
import { BalanceChart } from "./BalanceChart";
import { readRand, terms } from "@/lib/entry-values";
import { formatZar } from "@/lib/engine/money";
import { spring } from "@/lib/motion";
import { Sheet } from "./ui/Sheet";
import { useAppReducedMotion } from "./motion/primitives";

const button =
  "min-h-11 rounded-full bg-inset px-4 font-semibold text-ink motion-safe:transition-transform active:scale-95 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const iconButton =
  "inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-inset text-ink motion-safe:transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

function haptic() {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate(10);
    } catch {
      /* Ignore browsers that block vibration. */
    }
  }
}

export function LiveWidget({
  result,
  previous,
  adjust,
}: {
  result: Comparison;
  previous?: Comparison;
  adjust: (input: Comparison["input"]) => void;
}) {
  const { input, rows } = result;
  const reduceMotion = useAppReducedMotion();
  const choices = input.kind === "credit" ? terms.personal.choices : terms.home.choices;
  const cardField =
    input.kind === "credit-card-limit"
      ? "desiredLimitZar"
      : input.kind === "credit-card-payoff"
        ? "monthlyPaymentZar"
        : null;
  const [amount, setAmount] = useState("");
  const [sideBySide, setSideBySide] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const expandRef = useRef<HTMLButtonElement>(null);
  const rand = readRand(amount);
  const delta = comparisonDelta(previous, result);

  function triggerAdjust(next: Comparison["input"]) {
    haptic();
    adjust(next);
  }

  function renderBody(inSheet: boolean) {
    const compareGrid =
      sideBySide && rows.length > 1
        ? inSheet
          ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          : "flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 sm:grid sm:grid-cols-2 sm:overflow-visible"
        : "grid gap-0";
    return (
      <div className="grid gap-3">
        {delta && (
          <motion.div
            key={`${delta.change}-${delta.diffLabel}`}
            initial={reduceMotion ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={spring.snappy}
            data-live-delta=""
            className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-input bg-accent-soft px-3 py-2 text-footnote text-ink"
          >
            <span className="font-semibold text-accent tabular-nums">{delta.diffLabel}</span>
            {delta.change && <span className="text-ink-muted">{delta.change}</span>}
          </motion.div>
        )}
        {input.budgetZar !== undefined && (
          <p className="text-footnote text-ink-muted">
            Monthly budget {formatZar(input.budgetZar)}. Check each amount against your budget.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {input.kind === "insurance" &&
            [0, 1, 2, 3].map((claims) => (
              <button
                type="button"
                className={button + " aria-pressed:bg-accent-fill aria-pressed:text-on-accent"}
                key={claims}
                aria-pressed={claims === input.claims}
                onClick={() => triggerAdjust({ ...input, claims })}
              >
                {claims} claim{claims === 1 ? "" : "s"}
              </button>
            ))}
          {input.kind === "medical" &&
            careEvents.map((care) => (
              <button
                type="button"
                className={button + " aria-pressed:bg-accent-fill aria-pressed:text-on-accent"}
                key={care}
                aria-pressed={input.care === care}
                onClick={() => triggerAdjust({ ...input, care })}
              >
                {care === "gp_visit" ? "GP visit" : care.replaceAll("_", " ")}
              </button>
            ))}
          {(input.kind === "credit" || input.kind === "home-loan") &&
            choices.map((termMonths) => (
              <button
                type="button"
                key={termMonths}
                className={button + " aria-pressed:bg-accent-fill aria-pressed:text-on-accent"}
                aria-pressed={input.termMonths === termMonths}
                onClick={() => triggerAdjust({ ...input, termMonths })}
              >
                {termMonths} mo
              </button>
            ))}
        </div>
        {cardField && (
          <div className="grid gap-2">
            <label className="grid gap-1">
              {cardField === "desiredLimitZar"
                ? "New card limit in rand"
                : "New monthly payment in rand"}
              <input
                className="min-h-12 rounded-input bg-inset px-4"
                inputMode="decimal"
                placeholder={String(input[cardField])}
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
              />
            </label>
            <button
              type="button"
              className={button}
              disabled={rand === null || rand < 100 || rand > 1000000}
              onClick={() => {
                if (rand !== null) {
                  triggerAdjust({ ...input, [cardField]: rand });
                  setAmount("");
                }
              }}
            >
              Update comparison
            </button>
          </div>
        )}
        {result.notes.length > 0 && (
          <details>
            <summary className="min-h-11 cursor-pointer py-2 font-semibold">
              How these estimates work
            </summary>
            {result.notes.map((note) => (
              <p className="mb-2" key={note}>
                {note}
              </p>
            ))}
          </details>
        )}
        <div className={compareGrid}>
          {rows.map((row) => (
            <article
              key={row.productId}
              className={
                sideBySide && rows.length > 1
                  ? "grid min-w-[min(82vw,18rem)] snap-start content-start gap-2 rounded-card border border-line bg-shell p-4 sm:min-w-0"
                  : "grid gap-2 border-t border-line py-4"
              }
            >
              <h4 className="font-semibold">
                {row.provider} · {row.name}
              </h4>
              <p className="border-l-2 border-line-strong pl-3">{row.finePrintCatch}</p>
              <div className="flex flex-wrap items-baseline gap-x-2">
                <motion.strong
                  key={row.monthlyZar}
                  initial={reduceMotion ? false : { opacity: 0.55, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={spring.snappy}
                  className="text-title-2 tabular-nums"
                >
                  {formatZar(row.monthlyZar)}
                </motion.strong>
                <span className="text-ink-muted">{result.basis}</span>
              </div>
              <dl>
                {Object.entries(row.details).map(([label, value]) => (
                  <div className="flex flex-wrap justify-between gap-x-3 py-1" key={label}>
                    <dt>{label}</dt>
                    <dd className="font-semibold tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
              {!!row.balanceTrend?.length && <BalanceChart points={row.balanceTrend} />}
            </article>
          ))}
        </div>
      </div>
    );
  }

  return (
    <section aria-label="Live comparison" className="grid gap-3">
      <div className="flex items-start justify-between gap-2">
        <h3 className="min-w-0 text-title-2 font-semibold tracking-tight">{result.title}</h3>
        <div className="flex shrink-0 items-center gap-1.5">
          {rows.length > 1 && (
            <button
              type="button"
              className={iconButton}
              aria-label={sideBySide ? "Stack comparison" : "Compare side by side"}
              aria-pressed={sideBySide}
              title={sideBySide ? "Stack comparison" : "Compare side by side"}
              onClick={() => {
                haptic();
                setSideBySide((value) => !value);
              }}
            >
              {sideBySide ? (
                <Rows aria-hidden className="size-5" weight="bold" />
              ) : (
                <Columns aria-hidden className="size-5" weight="bold" />
              )}
            </button>
          )}
          <button
            ref={expandRef}
            type="button"
            className={iconButton}
            aria-label="Expand comparison"
            title="Expand comparison"
            onClick={() => {
              haptic();
              setExpanded(true);
            }}
          >
            <ArrowsOutSimple aria-hidden className="size-5" weight="bold" />
          </button>
        </div>
      </div>
      {renderBody(false)}
      <Sheet
        open={expanded}
        snap="full"
        title={result.title}
        returnFocus={() => expandRef.current}
        onClose={() => setExpanded(false)}
      >
        <div className="mx-auto max-w-[60rem] pb-6">{renderBody(true)}</div>
      </Sheet>
    </section>
  );
}
