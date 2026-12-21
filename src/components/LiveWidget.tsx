"use client";
import { useState } from "react";
import { careEvents } from "@/lib/realtime";
import type { Comparison } from "@/lib/voice-thread";
import { BalanceChart } from "./BalanceChart";
import { readRand, terms } from "@/lib/entry-values";
import { formatZar } from "@/lib/engine/money";
const button =
  "min-h-12 rounded-full bg-inset px-4 font-semibold motion-safe:transition-transform active:scale-95 disabled:opacity-50";
export function LiveWidget({
  result,
  adjust,
}: {
  result: Comparison;
  adjust: (input: Comparison["input"]) => void;
}) {
  const { input, rows } = result;
  const choices = input.kind === "credit" ? terms.personal.choices : terms.home.choices;
  const cardField =
    input.kind === "credit-card-limit"
      ? "desiredLimitZar"
      : input.kind === "credit-card-payoff"
        ? "monthlyPaymentZar"
        : null;
  const [amount, setAmount] = useState("");
  const rand = readRand(amount);
  return (
    <section aria-label="Live comparison" className="grid gap-3">
      <h3 className="text-title-2 font-semibold tracking-tight">{result.title}</h3>
      {input.budgetZar !== undefined && (
        <p>Monthly budget {formatZar(input.budgetZar)}. Check each amount against your budget.</p>
      )}
      <div className="flex flex-wrap gap-2">
        {input.kind === "insurance" &&
          [0, 1, 2, 3].map((claims) => (
            <button
              type="button"
              className={button + " aria-pressed:bg-accent-fill aria-pressed:text-on-accent"}
              key={claims}
              aria-pressed={claims === input.claims}
              onClick={() => adjust({ ...input, claims })}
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
              onClick={() => adjust({ ...input, care })}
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
              onClick={() => adjust({ ...input, termMonths })}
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
                adjust({ ...input, [cardField]: rand });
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
      {rows.map((row) => (
        <article key={row.productId} className="grid gap-2 border-t border-line py-4">
          <h4 className="font-semibold">
            {row.provider} · {row.name}
          </h4>
          <p className="border-l-2 border-line-strong pl-3">{row.finePrintCatch}</p>
          <div className="flex flex-wrap items-baseline gap-x-2">
            <strong className="text-title-2 tabular-nums">{formatZar(row.monthlyZar)}</strong>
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
    </section>
  );
}
