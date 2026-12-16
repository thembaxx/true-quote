"use client";
import TradeOff from "./TradeOff";
import { LimitInsight } from "./WorkingArea";
import { OFFER_NUMERIC_ATTRIBUTES } from "@/lib/verify/fields";
import { useReading } from "./ReadingPreferences";
import { PaymentPreview } from "./PaymentPreview";
import { ScenarioStudio } from "./ScenarioStudio";
import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { formatZar, toCents, toZar } from "@/lib/engine/money";
import {
  claimThreshold,
  metricValue,
  rankOptions,
  sharedMetrics,
  switching,
} from "@/lib/decision-lab";
import type { InlineOffer } from "@/lib/inline-result";
import { keepMoneyTogether } from "@/lib/keep-money";
import { readRand } from "@/lib/entry-values";
import { replyToOffer } from "@/lib/refine-event";
import { RateCardNote } from "./RateCardNote";
import { useQuoteDrop } from "./QuoteDrop";
const control =
  "block min-h-11 w-full min-w-0 rounded-input border border-line-strong bg-shell px-2 text-body";
const action = "min-h-11 text-left font-medium text-accent hover:underline";
const name = (o: InlineOffer) => o.provider + " · " + o.name;
const money = (v: number) => keepMoneyTogether(formatZar(v));
const questions = [
  "Confirm exclusions and provider eligibility",
  "Check once-off charges and waiting periods",
  "Confirm the effective date and payment terms",
];
export function Benefits({ offers, expanded }: { offers: InlineOffer[]; expanded?: boolean }) {
  return (
    <details open={expanded}>
      <summary className={action}>Compare benefit cover</summary>
      <p className="text-catch">
        The listed shares can depend on networks, limits and provider charges. A missing share means
        the comparison cannot confirm it.
      </p>
      <dl className="divide-y divide-line">
        {OFFER_NUMERIC_ATTRIBUTES.filter((f) => f.key.endsWith("CoverPct")).map((f) => (
          <div className="py-2" key={f.key}>
            <dt className="font-medium">{f.label}</dt>
            {offers.map((o) => {
              const value = metricValue(o, f.key);
              return (
                <dd key={o.productId} className="flex flex-wrap justify-between gap-2">
                  <span>{o.name}</span>
                  <strong>
                    {value === null || value > 100 ? "Check with provider" : value + "%"}
                  </strong>
                </dd>
              );
            })}
          </div>
        ))}
      </dl>
    </details>
  );
}
export function Switching({ offer, expanded }: { offer: InlineOffer; expanded?: boolean }) {
  const { values } = useQuoteDrop();
  const [payment, set] = useState("");
  const [fees, fee] = useState("");
  const [months, time] = useState(12);
  const now = readRand(payment),
    cost = readRand(fees);
  const result = now === null || cost === null ? null : switching(now, offer.monthlyZar, cost);
  return (
    <details open={expanded} className="border-t border-line py-1">
      <summary className={action}>Is switching worth it?</summary>
      <div className="space-y-3">
        <p>
          Compare equivalent cover at constant monthly prices. Include all cancellation and joining
          costs. Claims, increases and benefit changes are excluded.
        </p>
        {values.baseline && (
          <button className={action} type="button" onClick={() => set(values.baseline)}>
            Use reviewed payment · {money(Number(values.baseline))}
          </button>
        )}
        <label className="block">
          Current monthly payment (R)
          <input
            className={control}
            inputMode="decimal"
            value={payment}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        <label className="block">
          Total switching costs (R)
          <input
            className={control}
            inputMode="decimal"
            value={fees}
            onChange={(e) => fee(e.target.value)}
          />
        </label>
        {result ? (
          <>
            <p role="status">
              {result.breakEven === null
                ? "No monthly saving at these prices."
                : result.breakEven === 0
                  ? "Savings start with the first payment."
                  : "Switching costs recovered by month " + result.breakEven + "."}
            </p>
            <label className="block">
              Projection · {months} months
              <input
                type="range"
                min={1}
                max={24}
                className="block h-11 w-full accent-accent"
                value={months}
                onChange={(e) => time(e.target.valueAsNumber)}
              />
            </label>
            <div
              className="projection relative flex h-24 gap-1 before:absolute before:inset-x-0 before:top-1/2 before:border-t before:border-line-strong"
              aria-hidden
            >
              {Array.from({ length: 24 }, (_, i) => {
                const v = result.net(i + 1);
                return (
                  <div
                    key={i}
                    className={
                      "relative flex-1 " +
                      (v < 0 ? "bg-catch" : "bg-accent-fill") +
                      (months === i + 1 ? "" : " opacity-35")
                    }
                    style={{
                      [v < 0 ? "top" : "bottom"]: "50%",
                      height:
                        (Math.abs(v) /
                          Math.max(0.01, Math.abs(result.net(1)), Math.abs(result.net(24)))) *
                          50 +
                        "%",
                    }}
                  />
                );
              })}
            </div>
            <p className="projection flex justify-between text-ink-muted">
              <span>Month 1</span>
              <span>Above zero = saving</span>
              <span>Month 24</span>
            </p>
            <p className="font-semibold tabular-nums" aria-live="polite">
              {money(Math.abs(result.net(months)))}{" "}
              {result.net(months) < 0
                ? "extra cost"
                : result.net(months) > 0
                  ? "saved"
                  : "difference"}{" "}
              over {months} months after switching costs.
            </p>
          </>
        ) : (
          <p className="text-ink-muted">
            Enter both amounts. Enter zero only if there are no switching costs.
          </p>
        )}
      </div>
    </details>
  );
}
export function DecisionLab({
  offers,
  turn,
  months,
  initial = 0,
  scope,
  close,
}: {
  offers: InlineOffer[];
  turn: string;
  months?: number;
  initial?: number;
  scope?: string;
  close?: () => void;
}) {
  const { copy } = useReading();
  const metrics = sharedMetrics(offers);
  const reduce = useReducedMotion();
  const [order, sort] = useState<string[]>(() => {
    try {
      const stored = scope && JSON.parse(sessionStorage.getItem(scope) ?? "null");
      if (
        Array.isArray(stored) &&
        stored.length &&
        stored.every((k) => metrics.some((m) => m.key === k))
      )
        return stored;
    } catch {}
    return ["monthlyZar"];
  });
  const [pair, pick] = useState([initial, initial === 0 ? 1 : 0]);
  const [checked, mark] = useState<number[]>([]);
  const [mode, view] = useState<"Quick answer" | "Compare" | "Deep dive">("Compare");
  const [onlyChanges, filter] = useState(false);
  const [previous, restore] = useState<string[] | null>(null);
  const [claims, count] = useState(1);
  const a = offers[pair[0]],
    b = offers[pair[1]];
  if (!metrics.length || !a || !b)
    return <p>Select a verified comparison with at least two matching products.</p>;
  const ranked = rankOptions(offers, order);
  const winner = ranked[0];
  const runner = ranked[1];
  const decisive = order.find(
    (k) => toCents(metricValue(winner, k)!) !== toCents(metricValue(runner, k)!),
  );
  const alternatives = metrics.filter(
    (m) =>
      toCents(metricValue(winner, m.key)!) >
      Math.min(...offers.map((o) => toCents(metricValue(o, m.key)!))),
  );
  const differences = metrics.filter(
    (m) => toCents(metricValue(a, m.key)!) !== toCents(metricValue(b, m.key)!),
  );
  const threshold = claimThreshold(a, b);
  function change(next: string[]) {
    restore(order);
    sort(next);
    try {
      if (scope) sessionStorage.setItem(scope, JSON.stringify(next));
    } catch {
      /* Keep local state. */
    }
  }
  return (
    <section aria-label="Decision explorer" className="space-y-4 text-body wrap-anywhere text-ink">
      <div className="flex flex-wrap gap-1 rounded-input bg-inset p-1">
        {(["Quick answer", "Compare", "Deep dive"] as const).map((v) => (
          <button
            type="button"
            key={v}
            className="min-h-11 flex-auto rounded-control px-2 font-medium aria-pressed:bg-shell aria-pressed:text-accent"
            aria-pressed={mode === v}
            onClick={() => view(v)}
          >
            {v === "Quick answer" ? copy.quick : v === "Compare" ? copy.compare : copy.deep}
          </button>
        ))}
      </div>
      <label className="block font-medium">
        {copy.priority}
        <select
          className={control}
          value={order[0]}
          onChange={(e) =>
            change([e.target.value, ...order.filter((k) => k !== e.target.value)].slice(0, 2))
          }
        >
          {metrics.map((m) => (
            <option key={m.key} value={m.key}>
              {m.label}
            </option>
          ))}
        </select>
      </label>
      {metrics.length > 1 && mode !== "Quick answer" && (
        <label className="block">
          If tied, use
          <select
            className={control}
            value={order[1] ?? ""}
            onChange={(e) => change([order[0], e.target.value].filter(Boolean))}
          >
            <option value="">Original order</option>
            {metrics
              .filter((m) => m.key !== order[0])
              .map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label}
                </option>
              ))}
          </select>
        </label>
      )}
      <p className="text-ink-muted">
        Lowest first among these {offers.length} options. The original ranking stays in the answer.
      </p>

      <div aria-live="polite">
        <p className="text-catch">{winner.finePrintCatch}</p>
        <p>
          {decisive ? (
            <>
              {name(winner)} ranks first. {metrics.find((m) => m.key === decisive)?.label} is{" "}
              {money(
                toZar(
                  toCents(metricValue(runner, decisive)!) - toCents(metricValue(winner, decisive)!),
                ),
              )}{" "}
              lower than {runner.name}
              {decisive !== order[0] ? " after a tie on your first priority" : ""}.
            </>
          ) : (
            "The first two offers tie on your selected priorities. Original order breaks the tie."
          )}
        </p>
      </div>
      {previous && (
        <button className={action} type="button" onClick={() => change(previous)}>
          Restore previous priorities
        </button>
      )}
      <details>
        <summary className={action}>What could change the ranking?</summary>
        <p>These checks use shared amounts only. Benefits and exclusions can still differ.</p>
        {alternatives.length === 0 ? (
          <p>No other offer has a lower amount on the shared measures.</p>
        ) : (
          alternatives.map((m) => {
            const best = rankOptions(offers, [m.key])[0];
            return (
              <div key={m.key} className="border-t border-line py-2">
                <strong>{name(best)}</strong>
                <p className="text-catch">{best.finePrintCatch}</p>
                <button type="button" className={action} onClick={() => change([m.key, order[0]])}>
                  Prioritise {m.label.toLowerCase()} · {money(metricValue(best, m.key)!)}
                </button>
              </div>
            );
          })
        )}
      </details>
      <LimitInsight scope={scope} offers={offers} />
      {mode !== "Quick answer" && <TradeOff offers={offers} scope={scope} prioritise={change} />}
      <ScenarioStudio offers={offers} scope={scope} close={close} />
      <ol className="divide-y divide-line">
        {ranked.slice(0, mode === "Quick answer" ? 1 : undefined).map((o, i) => (
          <motion.li
            layout={reduce ? false : "position"}
            key={o.productId}
            className="space-y-1 py-3"
          >
            <strong>
              {i + 1} · {name(o)}
            </strong>
            <p className="text-catch">{keepMoneyTogether(o.finePrintCatch)}</p>
            {Array.from(new Set([...order, "monthlyZar"])).map((k) => (
              <p className="flex flex-wrap justify-between gap-1 tabular-nums" key={k}>
                {metrics.find((m) => m.key === k)?.label}
                <button
                  type="button"
                  className="min-h-11 text-accent underline decoration-dotted underline-offset-4"
                  aria-label={
                    "Ask about " + metrics.find((m) => m.key === k)!.label + " for " + name(o)
                  }
                  onClick={() => {
                    close?.();
                    requestAnimationFrame(() =>
                      replyToOffer(
                        o,
                        metrics.find((m) => m.key === k)!.label,
                        money(metricValue(o, k)!),
                        turn,
                        k,
                      ),
                    );
                  }}
                >
                  <strong>{money(metricValue(o, k)!)}</strong>
                </button>
              </p>
            ))}
            {mode === "Deep dive" && (
              <>
                <PaymentPreview offer={o} months={months} />
                <RateCardNote productId={o.productId} />
                <button
                  type="button"
                  className={action}
                  onClick={() => {
                    close?.();
                    replyToOffer(o, "the catch", o.finePrintCatch, turn, "catch");
                  }}
                >
                  Ask about this restriction
                </button>
              </>
            )}
          </motion.li>
        ))}
      </ol>
      <div hidden={mode === "Quick answer"} className="space-y-3">
        <h3 className="font-semibold">What explains the difference?</h3>
        {pair.map((index, i) => (
          <label key={i} className="block">
            {i ? "Compare with" : "Explore"}
            <select
              className={control}
              value={index}
              onChange={(e) => {
                pick(pair.map((p, j) => (j === i ? Number(e.target.value) : p)));
                mark([]);
              }}
            >
              {offers.map((o, j) => (
                <option key={o.productId} value={j} disabled={pair[1 - i] === j}>
                  {name(o)}
                </option>
              ))}
            </select>
          </label>
        ))}
        {a.category === "medical" && <Benefits offers={[a, b]} />}
        <p>
          Amounts for {a.name} relative to {b.name}. Charges can overlap or apply only to specific
          events. Do not add these rows together.
        </p>
        <label className="flex min-h-11 items-center gap-2">
          <input type="checkbox" checked={onlyChanges} onChange={(e) => filter(e.target.checked)} />
          {copy.differences} · {differences.length}
        </label>
        {onlyChanges && !differences.length && (
          <p>All shared amounts match. Check the restrictions separately.</p>
        )}{" "}
        <dl className="divide-y divide-line">
          {(onlyChanges ? differences : metrics).map((m) => {
            const first = metricValue(a, m.key)!,
              second = metricValue(b, m.key)!;
            const delta = toCents(first) - toCents(second);
            return (
              <div key={m.key} className="py-2">
                <dt>{m.label}</dt>
                <dd className="tabular-nums">
                  {money(first)} vs {money(second)} ·{" "}
                  <strong>
                    {delta === 0
                      ? "Equal"
                      : money(toZar(Math.abs(delta))) + (delta > 0 ? " more" : " less")}
                  </strong>
                </dd>
              </div>
            );
          })}
        </dl>
        {threshold && (
          <>
            <p>
              At constant premiums and one full excess per covered claim,{" "}
              {threshold.tie !== null ? "the plans tie at " + threshold.tie + " claims and " : ""}
              {threshold.leader.name} costs less from {threshold.flip} claims a year. Confirm that
              excesses apply to the same events.
            </p>
            <label className="block">
              Claims per year · {claims}
              <input
                className="block h-11 w-full accent-accent"
                type="range"
                min={0}
                max={12}
                value={claims}
                onChange={(e) => count(e.target.valueAsNumber)}
              />
            </label>
            {[a, b].map((o) => (
              <p key={o.productId}>
                {o.name} ·{" "}
                {money(
                  toZar(
                    12 * toCents(o.monthlyZar) + claims * toCents(metricValue(o, "excessZar")!),
                  ),
                )}{" "}
                for premiums and excesses
              </p>
            ))}
          </>
        )}
        {a.category !== "credit" && <Switching key={a.productId} offer={a} />}
        <details>
          <summary className={action}>
            Before choosing · {checked.length} of {questions.length} checked
          </summary>
          <p>Mark what you have confirmed for this pair. These checks stay in this view.</p>
          {questions.map((q, i) => (
            <label key={q} className="flex min-h-11 items-center gap-3">
              <input
                type="checkbox"
                className="size-5 shrink-0 accent-accent"
                checked={checked.includes(i)}
                onChange={(e) =>
                  mark(e.target.checked ? [...checked, i] : checked.filter((n) => n !== i))
                }
              />
              {q}
            </label>
          ))}
        </details>
      </div>
    </section>
  );
}
