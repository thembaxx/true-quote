"use client";
import { useRef, useState } from "react";
import { ArrowsOutSimple } from "@phosphor-icons/react/dist/csr/ArrowsOutSimple";
import { Columns } from "@phosphor-icons/react/dist/csr/Columns";
import { Rows } from "@phosphor-icons/react/dist/csr/Rows";
import { WarningCircle } from "@phosphor-icons/react/dist/csr/WarningCircle";
import { motion } from "motion/react";
import { careEvents } from "@/lib/realtime";
import { comparisonDelta, type Comparison } from "@/lib/voice-thread";
import { BalanceChart } from "./BalanceChart";
import { readRand, terms } from "@/lib/entry-values";
import { formatZar } from "@/lib/engine/money";
import { spring } from "@/lib/motion";
import { Sheet } from "./ui/Sheet";
import { ProviderTile } from "./ui/ProviderMark";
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
  result: original,
  setDock,
  latest,
  previous,
  adjust,
}: {
  result: Comparison;
  setDock?: (node: HTMLDivElement | null) => void;
  latest?: Comparison;
  previous?: Comparison;
  adjust: (input: Comparison["input"]) => void;
}) {
  const [opened, setOpened] = useState<{ at?: Comparison } | null>(null);
  const expanded = !!opened;
  const result = opened && latest && latest !== opened.at ? latest : original;
  const { input, rows } = result;
  const [month, setMonth] = useState(0);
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
  const expandRef = useRef<HTMLButtonElement>(null);
  const rand = readRand(amount);
  const delta = comparisonDelta(result === original ? previous : original, result);

  function triggerAdjust(next: Comparison["input"]) {
    haptic();
    adjust(next);
  }

  function renderBody(inSheet: boolean) {
    const compareGrid =
      sideBySide && rows.length > 1
        ? inSheet
          ? "flex min-w-0 snap-x snap-mandatory gap-4 overflow-x-auto pb-2 lg:grid lg:grid-cols-3"
          : "flex min-w-0 snap-x snap-mandatory gap-3 overflow-x-auto pb-2"
        : "grid gap-0";
    return (
      <div className="grid min-w-0 gap-3 text-body">
        {input.budgetZar !== undefined && (
          <p className="text-ink-muted">
            Monthly budget {formatZar(input.budgetZar)}. Check each amount against your budget.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {input.kind === "insurance" &&
            input.product !== "life" &&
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
        {input.kind === "insurance" && input.claims !== undefined && (
          <p className="text-ink-muted">
            Annual premium plus the full excess for each claim. Excludes payouts.
          </p>
        )}
        {input.kind === "medical" && input.care && (
          <p className="text-ink-muted">
            {rows[0]?.coverage?.find((item) => item.event === input.care)?.label ??
              input.care.replaceAll("_", " ")}{" "}
            , First event of the year. Premiums are separate.
          </p>
        )}
        {sideBySide && rows.length > 1 && (
          <p className="text-ink-muted">
            Swipe across offers
            {rows[0].balanceTrend?.length ? ". Move one chart to update all balances" : ""}.
          </p>
        )}
        <div className={compareGrid + " relative w-full [contain:inline-size]"}>
          {rows.map((row) => (
            <article
              key={row.productId}
              className={
                sideBySide && rows.length > 1
                  ? "grid min-w-0 shrink-0 grow basis-[min(84%,18rem)] snap-start content-start gap-3 border-t border-line py-4 pr-3"
                  : "grid gap-2 border-t border-line py-4"
              }
            >
              <h4 className="flex items-center gap-2 font-semibold">
                <ProviderTile name={row.provider} size="sm" />
                <span>
                  {row.provider}, {row.name}
                </span>
              </h4>
              <div className="rounded-2xl bg-inset/80 px-3.5 py-3">
                <p className="flex items-center gap-1.5 text-footnote font-medium text-catch">
                  <WarningCircle aria-hidden className="size-3.5 shrink-0" weight="fill" />
                  The catch
                </p>
                <p className="mt-1 text-pretty text-callout text-ink">{row.finePrintCatch}</p>
              </div>
              {delta && row === rows[0] && (
                <motion.div
                  data-live-delta=""
                  className="grid gap-1 rounded-input border border-line bg-inset px-3 py-2"
                  initial={reduceMotion ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={spring.snappy}
                >
                  {delta.change && <span>{delta.change}</span>}
                  <strong className="tabular-nums">{delta.diffLabel}</strong>
                  {delta.impact && <span>{delta.impact}</span>}
                </motion.div>
              )}
              {row.split && <CostSplit split={row.split} />}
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
              {!row.split && (
                <dl>
                  {Object.entries(row.details).map(([label, value]) => (
                    <div className="flex flex-wrap justify-between gap-x-3 py-1" key={label}>
                      <dt>{label}</dt>
                      <dd className="font-semibold tabular-nums">{value}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {!!row.balanceTrend?.length && (
                <BalanceChart points={row.balanceTrend} month={month} onMonth={setMonth} />
              )}
              {!!row.coverage?.length && (
                <details className="border-t border-line">
                  <summary className="min-h-11 cursor-pointer py-3 font-semibold">
                    Explore out-of-pocket costs
                  </summary>
                  <p className="mb-2 text-ink-muted">
                    Each example assumes the first event of the year. Check network rules and
                    benefit limits. Pick an event to compare all plans.
                  </p>
                  {row.coverage.map((item) => (
                    <button
                      key={item.event}
                      type="button"
                      aria-pressed={input.care === item.event}
                      className="grid min-h-14 w-full gap-2 rounded-control px-2 py-3 text-left aria-pressed:bg-inset"
                      onClick={() => triggerAdjust({ ...input, care: item.event })}
                    >
                      <span className="flex flex-wrap justify-between gap-x-2">
                        <span>{item.label}</span>
                        <strong className="tabular-nums">{formatZar(item.personalZar)}</strong>
                      </span>
                      <span
                        aria-hidden
                        className="h-1.5 overflow-hidden rounded-full bg-line-strong/25"
                      >
                        <motion.span
                          className="block h-full origin-left rounded-full bg-ink"
                          initial={false}
                          animate={{
                            scaleX: item.billZar > 0 ? item.personalZar / item.billZar : 0,
                          }}
                          transition={reduceMotion ? { duration: 0 } : spring.snappy}
                        />
                      </span>
                      <span className="text-ink-muted">Example bill {formatZar(item.billZar)}</span>
                    </button>
                  ))}
                </details>
              )}
            </article>
          ))}
        </div>
      </div>
    );
  }

  return (
    <section aria-label="Live comparison" className="grid min-w-0 gap-3">
      <div className="flex items-start justify-between gap-2">
        <h3 className="min-w-0 text-title-2 font-semibold tracking-normal">{result.title}</h3>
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
              setOpened({ at: latest });
            }}
          >
            <ArrowsOutSimple aria-hidden className="size-5" weight="bold" />
          </button>
        </div>
      </div>
      {!expanded && renderBody(false)}
      <Sheet
        open={expanded}
        wide
        footer={setDock ? <div className="mx-auto max-w-[36rem]" ref={setDock} /> : undefined}
        snap="full"
        title={result.title}
        returnFocus={() => expandRef.current}
        onClose={() => setOpened(null)}
      >
        <div className="mx-auto max-w-[60rem] pb-6">
          {rows.length > 1 && (
            <button
              type="button"
              className={button + " mb-3"}
              aria-pressed={sideBySide}
              onClick={() => setSideBySide((value) => !value)}
            >
              {sideBySide ? "Stack comparison" : "Compare side by side"}
            </button>
          )}
          {renderBody(true)}
        </div>
      </Sheet>
    </section>
  );
}

function CostSplit({ split }: { split: NonNullable<Comparison["rows"][number]["split"]> }) {
  const reduce = useAppReducedMotion();
  const care = split.kind === "care";
  const share =
    split.totalZar > 0 ? Math.min(Math.max(split.personalZar / split.totalZar, 0), 1) : 0;
  const personalPct = Math.round(share * 100);
  const otherPct = Math.max(0, 100 - personalPct);
  return (
    <div className="grid gap-2 py-2 tabular-nums" data-cost-split={split.kind}>
      <div className="flex flex-wrap justify-between gap-x-2 font-semibold">
        <span>
          {care ? "You pay" : "Combined excess"}{" "}
          <span className="font-normal text-ink-muted">({personalPct}%)</span>
        </span>
        <span>{formatZar(split.personalZar)}</span>
      </div>
      <div aria-hidden className="h-3 overflow-hidden rounded-full bg-line-strong/25">
        <motion.div
          initial={reduce ? false : { scaleX: 0 }}
          animate={{ scaleX: share }}
          transition={reduce ? { duration: 0 } : spring.gentle}
          className="h-full origin-left rounded-full bg-ink"
        />
      </div>
      <div className="flex flex-wrap justify-between gap-x-2">
        <span>
          {care ? "Medical aid pays" : "Annual premium"}{" "}
          <span className="text-ink-muted">({otherPct}%)</span>
        </span>
        <span>{formatZar(split.otherZar)}</span>
      </div>
      <div className="flex flex-wrap justify-between gap-x-2 border-t border-line pt-2 font-semibold">
        <span>{care ? "Typical event cost" : "Year including excess"}</span>
        <span>{formatZar(split.totalZar)}</span>
      </div>
    </div>
  );
}
