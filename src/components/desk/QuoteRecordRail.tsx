"use client";

import { ArrowUp, Lock, ShieldCheck } from "@phosphor-icons/react";
import { Button } from "@/components/ui/Button";
import { CountUp } from "@/components/ui/CountUp";
import { Pill } from "@/components/ui/Pill";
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
  reference,
  verified,
  locked,
  onLock,
  onRevise,
}: {
  summary: TurnSummary;
  reference?: string;
  verified: boolean;
  locked: boolean;
  onLock: () => void;
  onRevise: () => void;
}) {
  const cheapest = summary.cheapest;

  return (
    <section
      aria-labelledby="record-heading"
      className="desk-up flex flex-col overflow-hidden rounded-card border border-line bg-surface shadow-lift"
    >
      <header className="flex items-center justify-between gap-2 border-b border-line px-4 py-2.5">
        <h2
          id="record-heading"
          className="font-mono text-micro uppercase tracking-[0.14em] text-ink-subtle"
        >
          Quote record
        </h2>
        <Pill tone={verified ? "verify" : "neutral"} dot>
          {verified ? "Checked" : "Unverified"}
        </Pill>
      </header>

      <div className="flex flex-col gap-3 px-4 pb-4 pt-3.5">
        <div>
          <p className="font-mono text-micro uppercase tracking-[0.12em] text-accent">
            Lowest priced
          </p>
          {cheapest ? (
            <>
              <h3 className="mt-1.5 font-serif text-[1.35rem] font-semibold leading-tight text-ink">
                {cheapest.provider}
              </h3>
              <p className="text-callout text-ink-muted">{cheapest.name}</p>
            </>
          ) : (
            <h3 className="mt-1.5 font-serif text-[1.35rem] font-semibold leading-tight text-ink">
              {summary.headlineLabel}
            </h3>
          )}
          <p className="mt-1.5 font-mono text-caption text-ink-subtle">
            {locked && reference ? reference : "Not locked · indicative"}
          </p>
        </div>

        {cheapest && (
          <div className="flex items-end justify-between gap-3 border-y border-line py-3">
            <div className="min-w-0">
              <p className="text-caption text-ink-muted">Indicative, monthly</p>
              <p className="mt-0.5 text-caption text-ink-subtle">
                {cheapest.category === "credit" ? "instalment and fees" : "premium before scheme rules"}
              </p>
            </div>
            <CountUp
              value={cheapest.monthlyZar}
              format={formatZar}
              className="figure shrink-0 text-[1.75rem] font-semibold leading-none text-ink"
            />
          </div>
        )}

        <dl className="flex flex-col gap-2 text-callout">
          <Line label="Average" value={formatZar(summary.averageZar)} note={`${summary.count} priced`} />
          <Line label="Rate table" value={summary.source} />
          {summary.note && (
            <Line label={summary.note.label} value={formatZar(summary.note.zar)} />
          )}
        </dl>

        <div className="flex flex-col gap-2 border-t border-line pt-3.5">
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
          <Button
            variant="secondary"
            fullWidth
            onClick={onRevise}
            icon={<ArrowUp aria-hidden className="size-4" weight="bold" />}
          >
            Ask for a change
          </Button>
        </div>

        <p className="flex items-start gap-1.5 text-caption leading-relaxed text-ink-subtle">
          <ShieldCheck aria-hidden className="mt-px size-3.5 shrink-0 text-verify" weight="fill" />
          <span>Indicative only. Underwriting sits with the provider.</span>
        </p>
      </div>
    </section>
  );
}

function Line({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="flex items-baseline gap-2">
      <dt className="shrink-0 text-ink-muted">{label}</dt>
      <span aria-hidden className="leader" />
      <dd className="figure shrink-0 text-right text-ink">
        {value}
        {note && <span className="ml-1 font-sans text-[0.6875rem] text-ink-subtle">{note}</span>}
      </dd>
    </div>
  );
}

