"use client";
import { useState } from "react";
import { CaretDown, PaperPlaneRight } from "@phosphor-icons/react";
import { Disclosure } from "./ui/Accordion";
import { Stepper } from "@/components/ui/Stepper";
import { ChipGroup } from "@/components/ui/ChipGroup";
import { gpBreakdown, MAX_GP_VISITS } from "@/lib/engine/explore";
import { formatZar } from "@/lib/engine/money";
import { describeGpOutcome, offerSeriesLabel, resolveGpPair } from "@/lib/gp-comparison";
import { validVisits } from "@/lib/scenario-state";
import type { InlineOffer } from "@/lib/inline-result";
import { useGpSession } from "./GpSession";
import type { AnnualRerunInputs } from "@/lib/annual-handoff";

export function InlineGpAdjustment({
  offers,
  best,
  initial,
  recorded,
  onVisitsChange,
  adaptive = false,
}: {
  initial?: number;
  recorded?: number;
  onVisitsChange?: (visits: number) => void;
  offers: InlineOffer[];
  best: InlineOffer;
  turnId?: string;
  adaptive?: boolean;
}) {
  const session = useGpSession();
  const original = validVisits(recorded) ? recorded : validVisits(initial) ? initial : 0;
  const [local, setLocal] = useState(validVisits(initial) ? initial : 0);
  const [split, setSplit] = useState(false);
  const visits = session?.visits ?? (onVisitsChange && validVisits(initial) ? initial : local);
  const change = session?.setVisits ?? onVisitsChange ?? setLocal;
  const reset = session?.reset ?? (() => change(original));
  const ids = session?.ids;
  const pair = resolveGpPair(offers, { firstId: ids?.[0] ?? best.productId, secondId: ids?.[1] });
  const picker = session && (
    <fieldset className="grid min-w-0 gap-2 text-body">
      <legend>Choose two plans for the GP preview</legend>
      {session.ids.map((id, i) => {
        const selected = offers.find((o) => o.productId === id);
        return (
          <label key={i} className="min-w-0">
            Plan {i + 1}
            <select
              aria-label={"GP plan " + (i + 1)}
              value={selected ? id : ""}
              className="block min-h-11 w-full rounded-input bg-shell px-2 text-ink"
              onChange={(event) =>
                session.setPair(session.ids.map((v, j) => (i === j ? event.target.value : v)))
              }
            >
              <option value="" disabled>
                Choose a plan
              </option>
              {offers
                .filter((o) => o.productId !== session.ids[1 - i])
                .map((o) => (
                  <option key={o.productId} value={o.productId}>
                    {offerSeriesLabel(o)}
                  </option>
                ))}
            </select>
            {selected && <span className="block text-catch">{selected.finePrintCatch}</span>}
          </label>
        );
      })}
    </fieldset>
  );
  if (!pair.ok || (ids && !ids[1]))
    return (
      <div
        data-inline-adjustment=""
        className="space-y-2 rounded-input bg-inset/60 px-3 py-2 text-body"
      >
        {picker}
        <p role="status">
          {ids && !ids[1]
            ? "Choose a second plan to compare GP costs."
            : "This pair cannot be compared. Review the original offers or choose another plan."}
        </p>
      </div>
    );
  const [first, second] = pair.pair;
  const outcome = describeGpOutcome(first, second, visits);
  const largest = Math.max(outcome.first ?? 0, outcome.second ?? 0);
  const handoff = session?.handoff;
  const delta = visits - original;
  const recordedValid = validVisits(recorded);
  const caption = adaptive
    ? "Yearly premiums + GP costs only · among these plans"
    : "Yearly premiums + GP costs only";
  const preview = (
    <div
      data-inline-adjustment=""
      className="rounded-input bg-inset/60 px-3 py-3 @min-[48rem]:px-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <span className="inline-flex flex-wrap items-center gap-1.5 text-caption font-medium text-ink-muted">
          <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-verify" />
          Live estimate
          <span className="font-normal tabular-nums text-ink-subtle">
            · {visits} {visits === 1 ? "visit" : "visits"} a year
          </span>
        </span>
        {!adaptive && delta !== 0 && (
          <span className="inline-flex flex-wrap items-center gap-x-2 text-caption tabular-nums text-ink-muted">
            {recordedValid && (
              <span>
                {delta > 0 ? "+" : ""}
                {delta} {Math.abs(delta) === 1 ? "visit" : "visits"} vs recorded {original}
              </span>
            )}
            <button
              type="button"
              onClick={reset}
              aria-label={`Reset GP visits to ${original}`}
              className="min-h-11 rounded-xs px-1 font-medium text-ink-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink"
            >
              Reset
            </button>
          </span>
        )}
      </div>
      {picker && <div className="mt-2">{picker}</div>}
      <div className="@min-[48rem]:mt-2 @min-[48rem]:grid @min-[48rem]:grid-cols-[minmax(0,19rem)_minmax(0,1fr)] @min-[48rem]:items-start @min-[48rem]:gap-x-6">
        <div className="mt-2 flex min-w-0 flex-col gap-2 @min-[48rem]:mt-0">
          <Stepper
            inline
            label={onVisitsChange ? "GP visits per year" : "GP visits a year"}
            value={visits}
            min={0}
            max={MAX_GP_VISITS}
            onChange={change}
          />
          <ChipGroup
            label="GP visit quick choices"
            value={visits}
            options={[0, 2, 4, 6, 12]
              .filter((n) => n <= MAX_GP_VISITS)
              .map((n) => ({
                value: n,
                label: `${n}`,
                ariaLabel: `${n} ${n === 1 ? "visit" : "visits"}`,
              }))}
            onChange={change}
          />
        </div>
        <div className="mt-2 flex min-w-0 flex-col gap-1 @min-[48rem]:mt-0">
          <span className="text-body text-ink-muted">{caption}</span>
          {outcome.first !== null && outcome.second !== null && (
            <dl className="mt-1 grid min-w-0 gap-4 border-t border-line pt-3">
              {[
                { offer: first, amount: outcome.first },
                { offer: second, amount: outcome.second },
              ].map(({ offer, amount }) => {
                const parts = gpBreakdown(offer, visits);
                return (
                  <div
                    key={offer.productId}
                    className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-2"
                  >
                    <dt className="min-w-0 flex-1 basis-36 wrap-anywhere text-body text-ink-muted">
                      {offerSeriesLabel(offer)}
                    </dt>
                    <dd className="contents">
                      <span className="figure wrap-anywhere text-figure-row font-semibold text-ink">
                        {formatZar(amount)}
                      </span>
                      {parts && largest > 0 && (
                        <>
                          <span
                            aria-hidden
                            className="mt-1.5 flex h-2.5 w-full overflow-hidden rounded-full bg-line"
                          >
                            <span
                              className="bg-verify"
                              style={{ width: (100 * parts.premium) / largest + "%" }}
                            />
                            <span
                              className="bg-catch"
                              style={{ width: (100 * parts.care) / largest + "%" }}
                            />
                          </span>
                          {split && (
                            <span className="mt-2 grid w-full gap-1 text-callout tabular-nums">
                              <span className="flex flex-wrap justify-between gap-x-1 text-verify">
                                <span>Premiums</span>
                                <span>{formatZar(parts.premium)}</span>
                              </span>
                              <span className="flex flex-wrap justify-between gap-x-1 text-catch">
                                <span>GP visits</span>
                                <span>{formatZar(parts.care)}</span>
                              </span>
                            </span>
                          )}
                        </>
                      )}
                    </dd>
                  </div>
                );
              })}
            </dl>
          )}
          {/* Neutral ink: "cheaper" is a fact about these plans, not an endorsement. */}
          <p role="status" className="mt-2 text-body font-medium text-ink">
            {outcome.statusText}
          </p>
          {largest > 0 && (
            <button
              type="button"
              className="min-h-11 self-start text-callout font-medium text-ink-muted"
              aria-expanded={split}
              onClick={() => setSplit(!split)}
            >
              {split ? "Hide cost breakdown" : "Separate premiums and GP costs"}
            </button>
          )}
          {adaptive && (
            <p className="mt-1 text-pretty text-body text-ink-muted">{outcome.statement}</p>
          )}
          {adaptive && outcome.switchAt !== null && (
            <div className="flex flex-wrap gap-2">
              {[outcome.switchAt - 1, outcome.switchAt].map((n) => (
                <button
                  type="button"
                  className="min-h-11 font-medium text-ink-muted"
                  key={n}
                  onClick={() => change(n)}
                >
                  Inspect {n} {n === 1 ? "visit" : "visits"}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      {adaptive && visits !== original && (
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line/70 pt-2 text-body text-ink-muted">
          <span>
            Showing {visits} {visits === 1 ? "visit" : "visits"}
            {recordedValid ? ` · recorded ${original}` : ""}
          </span>
          <button
            type="button"
            className="min-h-11 rounded-xs font-medium text-ink-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            onClick={reset}
          >
            Reset to {original} {original === 1 ? "visit" : "visits"}
          </button>

          {handoff && outcome.first !== null && (
            <details key={JSON.stringify([ids, visits])} className="w-full">
              <summary className="flex min-h-11 cursor-pointer items-center gap-1.5 py-2 text-body font-medium text-ink">
                Review full-year inputs
                <CaretDown aria-hidden className="size-4 shrink-0" />
              </summary>
              <Review inputs={handoff.inputs} visits={visits} />
              <p className="mt-2 text-callout text-ink-muted">
                Send this change to QuoteDesk and reprice the full year for this pair.
              </p>
              <button
                type="button"
                onClick={handoff.submit}
                className="mt-1 inline-flex min-h-11 items-center gap-2 rounded-control bg-accent-fill px-4 text-callout font-medium text-on-accent transition-colors duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:bg-accent-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <PaperPlaneRight aria-hidden className="size-4" />
                Recalculate the full year
              </button>
              {handoff.problem && (
                <p role="status" className="mt-1 text-callout text-catch">
                  {handoff.problem}
                </p>
              )}
            </details>
          )}
        </div>
      )}
    </div>
  );
  if (!onVisitsChange || adaptive || session) return preview;
  return (
    <Disclosure
      className="border-y border-line"
      defaultOpen={visits > 0}
      label={
        <span className="flex flex-1 flex-wrap items-baseline justify-between gap-x-2">
          <span>Compare yearly costs</span>
          <span className="text-footnote font-normal text-ink-muted">
            {visits} {visits === 1 ? "GP visit" : "GP visits"}
          </span>
        </span>
      }
      triggerClassName="text-ink"
    >
      {preview}
    </Disclosure>
  );
}

function Review({ inputs: i, visits }: { inputs: AnnualRerunInputs; visits: number }) {
  return (
    <div className="space-y-1 text-body text-ink">
      <p>
        GP visits change from {i.gpVisitsPerYear} to {visits}. Other inputs stay the same. Saving
        the original offer does not save this preview.
      </p>
      <p>
        Adults {i.adults ?? 1} · Children {i.children}
        {i.childAges?.length ? " (ages " + i.childAges.join(", ") + ")" : ""}
      </p>
      {i.ageYears !== undefined && <p>Member age {i.ageYears}</p>}
      {i.creditableCoverYears !== undefined && <p>Previous cover {i.creditableCoverYears} years</p>}
      <p>
        Specialist visits {i.specialistVisitsPerYear} · Admissions {i.admissionsPerYear}
      </p>
      {i.chronicMonthlyZar !== undefined && (
        <p>Monthly chronic medicine {formatZar(i.chronicMonthlyZar)}</p>
      )}
      {i.maxMonthlyBudgetZar !== undefined && (
        <p>Monthly budget {formatZar(i.maxMonthlyBudgetZar)}</p>
      )}
      {i.providers?.length && <p>Schemes {i.providers.join(", ")}</p>}
      {i.tiers?.length && <p>Plan types {i.tiers.join(", ")}</p>}
      {i.limit !== undefined && <p>Up to {i.limit} results. A plan may fall outside the list.</p>}
    </div>
  );
}
