"use client";

import { ArrowUp, Lock, ShieldCheck } from "@phosphor-icons/react";
import { Button } from "@/components/ui/Button";
import { CountUp } from "@/components/ui/CountUp";
import { formatZar } from "@/lib/engine/money";
import type { TurnSummary } from "@/lib/turn-summary";

/**
 * The record rail: the same slot the reference desk gives its itemised
 * receipt. It holds the cheapest priced option, the figures behind the
 * verdict, and the two decisions that follow — lock it, or ask for a change.
 * Nothing here is a line item sum that does not exist: each row names where
 * its number comes from.
 */
export function QuoteRecordRail({
  summary,
  verified,
  locked,
  onLock,
  onRevise,
}: {
  summary: TurnSummary;
  verified: boolean;
  locked: boolean;
  onLock: () => void;
  onRevise: () => void;
}) {
  const cheapest = summary.cheapest;

  return (
    <section
      aria-labelledby="record-heading"
      className="desk-up flex flex-col xl:border-l xl:border-line xl:pl-7"
    >
      <header className="flex items-center justify-between gap-3 border-t-2 border-ink pt-3">
        <h2
          id="record-heading"
          className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-subtle"
        >
          Quote record
        </h2>
        <span
          className={
            "inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.1em] " +
            (verified ? "text-verify" : "text-warn")
          }
        >
          <span aria-hidden className="size-1.5 rounded-full bg-current" />
          {verified ? "Checked" : "Unverified"}
        </span>
      </header>

      <div className="flex flex-col pt-5">
        {cheapest ? (
          <>
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-subtle">
              Lowest priced
            </p>
            <h3 className="mt-2 font-serif text-[1.625rem] font-medium leading-tight tracking-[-0.02em] text-ink">
              {cheapest.provider}
            </h3>
            <p className="mt-0.5 text-[0.9375rem] leading-snug text-ink-muted">{cheapest.name}</p>
          </>
        ) : (
          <h3 className="font-serif text-[1.625rem] font-medium leading-tight text-ink">
            {summary.headlineLabel}
          </h3>
        )}

        <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.08em] text-ink-subtle">
          {locked ? "Locked · indicative" : "Not locked · indicative"}
        </p>

        {cheapest && (
          <div className="mt-5 flex items-baseline justify-between gap-3 border-y border-line py-3">
            <span className="text-caption text-ink-muted">Monthly</span>
            <span className="flex items-baseline gap-1.5 whitespace-nowrap">
              <CountUp
                value={cheapest.monthlyZar}
                format={formatZar}
                className="font-serif text-[2.125rem] font-medium leading-none tracking-[-0.03em] tabular-nums text-ink"
              />
              <span className="text-caption text-ink-muted">/ mo</span>
            </span>
          </div>
        )}

        {cheapest && (
          <p className="mt-2 text-caption leading-relaxed text-ink-subtle">
            {cheapest.category === "credit"
              ? "Instalment and fees, indicative."
              : "Premium before scheme rules, indicative."}
          </p>
        )}

        <dl className="mt-4 flex flex-col gap-2.5 border-b border-line pb-4 text-caption">
          <Line label="Average" value={formatZar(summary.averageZar)} note={`${summary.count} priced`} />
          <Line label="Rate table" value={summary.source} />
          {summary.note && <Line label={summary.note.label} value={formatZar(summary.note.zar)} />}
        </dl>

        <div className="mt-5 flex flex-col gap-1">
          <Button
            onClick={onLock}
            fullWidth
            disabled={!cheapest || !verified}
            icon={<Lock aria-hidden className="size-4" weight="bold" />}
            title={
              !verified
                ? "The rate table did not back this turn, so nothing can be locked."
                : !cheapest
                  ? "This view mixes products, so lock from the card you want."
                  : undefined
            }
          >
            {locked ? "Locked · open record" : "Lock this quote"}
          </Button>
          <button
            type="button"
            onClick={onRevise}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-control text-caption font-semibold text-ink-muted transition-colors duration-short hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <ArrowUp aria-hidden className="size-3.5" weight="bold" />
            Ask for a change
          </button>
        </div>

        <p className="mt-2 flex items-start gap-1.5 border-t border-line pt-3 text-caption leading-relaxed text-ink-subtle">
          <ShieldCheck aria-hidden className="mt-px size-3.5 shrink-0 text-verify" weight="fill" />
          <span>Indicative only. Underwriting sits with the provider.</span>
        </p>
      </div>
    </section>
  );
}

function Line({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="flex min-w-0 items-baseline gap-2">
      <dt className="shrink-0 text-ink-muted">{label}</dt>
      <span aria-hidden className="leader min-w-3" />
      <dd className="min-w-0 break-words text-right text-ink">
        {value}
        {note && <span className="ml-1 font-sans text-[0.6875rem] text-ink-subtle">{note}</span>}
      </dd>
    </div>
  );
}
