"use client";
import { useState } from "react";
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
  const original = validVisits(recorded) ? recorded : 0;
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
      <div className="space-y-2 text-body">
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
  const preview = (
    <div data-inline-adjustment="" className="rounded-input bg-inset/60 px-3 py-2">
      {picker}
      <div className="flex flex-col gap-2">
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
        <span className="text-body text-ink-muted">
          {adaptive
            ? "Yearly premiums + GP costs only · among these plans"
            : "Yearly premiums + GP costs only"}
        </span>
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
                            className="bg-accent"
                            style={{ width: (100 * parts.premium) / largest + "%" }}
                          />
                          <span
                            className="bg-catch"
                            style={{ width: (100 * parts.care) / largest + "%" }}
                          />
                        </span>
                        {split && (
                          <span className="mt-2 grid w-full gap-1 text-callout tabular-nums">
                            <span className="flex flex-wrap justify-between gap-x-1 text-accent">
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
      </div>
      {/* Neutral ink: "cheaper" is a fact about these plans, not an endorsement. */}
      <p role="status" className="mt-2 text-body font-medium text-ink">
        {outcome.statusText}
      </p>
      {largest > 0 && (
        <button
          type="button"
          className="min-h-11 text-callout font-medium text-accent"
          aria-expanded={split}
          onClick={() => setSplit(!split)}
        >
          {split ? "Hide cost breakdown" : "Separate premiums and GP costs"}
        </button>
      )}
      {adaptive && <p className="mt-1 text-pretty text-body text-ink-muted">{outcome.statement}</p>}
      {adaptive && outcome.switchAt !== null && (
        <div className="flex flex-wrap gap-2">
          {[outcome.switchAt - 1, outcome.switchAt].map((n) => (
            <button
              type="button"
              className="min-h-11 text-accent"
              key={n}
              onClick={() => change(n)}
            >
              Inspect {n} {n === 1 ? "visit" : "visits"}
            </button>
          ))}
        </div>
      )}
      {adaptive && visits !== original && (
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-body text-ink-muted">
          <span>
            Showing {visits} {visits === 1 ? "visit" : "visits"}
            {validVisits(recorded) ? ` · recorded ${original}` : ""}
          </span>
          <button
            type="button"
            className="min-h-11 rounded-xs font-medium text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            onClick={reset}
          >
            Reset to {original} {original === 1 ? "visit" : "visits"}
          </button>

          {handoff && outcome.first !== null && (
            <details key={JSON.stringify([ids, visits])} className="w-full">
              <summary className="min-h-11 cursor-pointer py-2 text-accent">
                Review full-year inputs
              </summary>
              <Review inputs={handoff.inputs} visits={visits} />
              <button
                type="button"
                onClick={handoff.submit}
                className="min-h-11 font-medium text-accent"
              >
                Recalculate the full year
              </button>
              {handoff.problem && <p role="status">{handoff.problem}</p>}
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
      triggerClassName="text-accent"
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
