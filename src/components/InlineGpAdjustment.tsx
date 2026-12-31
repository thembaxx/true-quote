"use client";
import { useState } from "react";
import { CaretDown } from "@phosphor-icons/react/dist/csr/CaretDown";
import { PaperPlaneRight } from "@phosphor-icons/react/dist/csr/PaperPlaneRight";
import { Disclosure } from "./ui/Accordion";
import { GpAnnualCounts, GpPairPicker, type GpAnnualCare } from "./GpComparisonControls";
import { gpBreakdown } from "@/lib/engine/explore";
import { formatZar } from "@/lib/engine/money";
import {
  describeGpOutcome,
  offerSeriesLabel,
  resolveGpPair,
  compareGpScenario,
} from "@/lib/gp-comparison";
import { GpChangeSummary } from "./GpChangeSummary";
import { useTurnId } from "./verify-context";
import { validVisits } from "@/lib/scenario-state";
import type { InlineOffer } from "@/lib/inline-result";
import { useGpSession } from "./GpSession";
import { annualCare, type AnnualRerunInputs, type AnnualRerunRequest } from "@/lib/annual-handoff";
import { annualDraftFor } from "./annual-request";

export function InlineGpAdjustment({
  offers,
  best,
  initial,
  recorded,
  onVisitsChange,
  adaptive = false,
  annual = null,
  onAnnualRequest,
}: {
  initial?: number;
  recorded?: number;
  onVisitsChange?: (visits: number) => void;
  offers: InlineOffer[];
  best: InlineOffer;
  turnId?: string;
  adaptive?: boolean;
  annual?: AnnualRerunInputs | null;
  onAnnualRequest?: (request: AnnualRerunRequest) => boolean;
}) {
  const source = useTurnId();
  const session = useGpSession();
  const recordedOriginal = validVisits(recorded) ? recorded : undefined;
  // `initial` is the current controlled count when no count is recorded.
  // Keep this pair's starting value separate or its first edit disappears
  // from the before/after narrative.
  const [startingVisits, setStartingVisits] = useState(() => (validVisits(initial) ? initial : 0));
  const original = recordedOriginal ?? startingVisits;
  const [local, setLocal] = useState(validVisits(initial) ? initial : 0);
  const [localPair, setLocalPair] = useState<[string, string] | null>(null);
  const [localSpecialist, setLocalSpecialist] = useState(annual?.specialistVisitsPerYear ?? 0);
  const [split, setSplit] = useState(false);
  const visits = session?.visits ?? (onVisitsChange && validVisits(initial) ? initial : local);
  const change = session?.setVisits ?? onVisitsChange ?? setLocal;
  const specialistSource = annual?.specialistVisitsPerYear ?? 0;
  const reset =
    session?.reset ??
    (() => {
      change(original);
      setLocalSpecialist(specialistSource);
    });
  const ids: [string, string] = session?.ids ??
    localPair ?? [
      best.productId,
      offers.find((offer) => offer.productId !== best.productId)?.productId ?? "",
    ];
  const changePair = (next: [string, string]) => {
    const specialistSource = annual?.specialistVisitsPerYear ?? 0;
    if (session) {
      session.setPair(next);
    } else {
      setStartingVisits(original);
      onVisitsChange?.(original);
      setLocalPair(next);
      setLocal(original);
      setLocalSpecialist(specialistSource);
    }
  };
  const care: GpAnnualCare = {
    visits,
    specialistVisits: session?.specialistVisits ?? localSpecialist,
    chronicMonthlyZar: annual?.chronicMonthlyZar,
    admissionsPerYear: annual?.admissionsPerYear ?? 0,
  };
  const changeCare = (next: GpAnnualCare) => {
    change(next.visits);
    if (session) session.setSpecialistVisits(next.specialistVisits);
    else setLocalSpecialist(next.specialistVisits);
  };
  const pair = resolveGpPair(offers, { firstId: ids?.[0] ?? best.productId, secondId: ids?.[1] });
  const picker = (session || annual) && (
    <GpPairPicker offers={offers} ids={ids} onChange={changePair} legend="Plans to compare" />
  );
  if (!pair.ok || (ids && !ids[1])) {
    const missingId =
      !pair.ok && pair.reason === "missing_first"
        ? ids[0]
        : !pair.ok && pair.reason === "missing_second"
          ? ids[1]
          : null;
    return (
      <div
        data-inline-adjustment=""
        className="space-y-2 rounded-input bg-inset/60 px-3 py-2 text-body"
      >
        {picker}
        <p role="status">
          {ids && !ids[1]
            ? "Choose a second plan to compare GP costs."
            : missingId
              ? `The requested plan (${missingId}) is outside the returned results. Choose another plan or run the original comparison again.`
              : "This pair cannot be compared. Review the original offers or choose another plan."}
        </p>
      </div>
    );
  }
  const [first, second] = pair.pair;
  const outcome = describeGpOutcome(first, second, visits);
  const largest = Math.max(outcome.first ?? 0, outcome.second ?? 0);
  const sourceTurn = session?.source ?? source;
  const handoff =
    session?.handoff ??
    (annual && pair.ok && onAnnualRequest
      ? {
          source: session?.source ?? source,
          inputs: annualCare(annual, visits, care.specialistVisits) as AnnualRerunInputs,
          problem: "",
          submit() {
            if (!sourceTurn) return false;
            return onAnnualRequest(
              annualDraftFor(sourceTurn, annual, ids, visits, care.specialistVisits),
            );
          },
        }
      : null);
  const delta = visits - original;
  const recordedValid = validVisits(recorded);
  const caption = adaptive
    ? "Yearly premiums + GP costs only, among these plans"
    : "Yearly premiums + GP costs only";
  const preview = (
    <div
      data-inline-adjustment=""
      className="rounded-input bg-inset/60 px-3 py-3 @min-[48rem]:px-4"
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2">
        <span className="text-balance text-caption font-medium text-ink-muted">{caption}</span>
        {!adaptive && (
          <button
            type="button"
            onClick={reset}
            disabled={delta === 0}
            aria-label={`Reset GP visits to ${original}`}
            className="min-h-11 disabled:invisible rounded-xs px-1 font-medium text-ink-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink"
          >
            Reset
          </button>
        )}
      </div>
      {picker && <div className="mt-2">{picker}</div>}
      <div className="@min-[48rem]:mt-2 @min-[48rem]:grid @min-[48rem]:grid-cols-[minmax(0,19rem)_minmax(0,1fr)] @min-[48rem]:items-start @min-[48rem]:gap-x-6">
        <div className="mt-2 flex min-w-0 flex-col gap-2 @min-[48rem]:mt-0">
          <GpAnnualCounts care={care} onChange={changeCare} onlyGp />
        </div>
        <div className="mt-2 flex min-w-0 flex-col gap-1 @min-[48rem]:mt-0">
          {adaptive && (
            <p className="text-callout text-ink-muted">
              Specialist visits {care.specialistVisits}; chronic medicine{" "}
              {care.chronicMonthlyZar === undefined
                ? "not specified"
                : `${formatZar(care.chronicMonthlyZar)} a month`}
              ; hospital admissions {care.admissionsPerYear}.
            </p>
          )}
          {largest > 0 && (
            <button
              type="button"
              className="inline-flex min-h-11 items-center justify-between gap-1 text-left text-callout font-medium text-link"
              aria-label={
                split ? "Hide cost breakdown" : "Cost breakdown, Separate premiums and GP costs"
              }
              aria-expanded={split}
              onClick={() => setSplit(!split)}
            >
              {split ? "Hide cost breakdown" : "Cost breakdown"}
              <CaretDown
                aria-hidden
                className={`size-4 shrink-0 motion-safe:transition-transform duration-short ${split ? "rotate-180" : ""}`}
              />
            </button>
          )}
          {outcome.first !== null && outcome.second !== null && (
            <dl data-gp-breakdown="" className="mt-1 grid min-w-0 gap-4 border-t border-line pt-3">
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
                      <span
                        key={amount}
                        className="figure wrap-anywhere text-figure-row font-semibold text-ink"
                      >
                        {formatZar(amount)}
                      </span>
                      {parts && largest > 0 && (
                        <>
                          <span
                            aria-hidden
                            className="relative mt-1.5 flex h-2.5 w-full overflow-hidden rounded-full bg-line"
                          >
                            <span
                              className="absolute inset-0 origin-left bg-catch transition-transform duration-short ease-ui motion-reduce:transition-none"
                              style={{
                                transform: `scaleX(${Math.min(1, (parts.premium + parts.care) / largest)})`,
                              }}
                            />
                            <span
                              className="absolute inset-0 origin-left bg-ink-muted transition-transform duration-short ease-ui motion-reduce:transition-none"
                              style={{
                                transform: `scaleX(${Math.min(1, parts.premium / largest)})`,
                              }}
                            />
                          </span>
                          {split && (
                            <span
                              data-cost-parts=""
                              className="mt-2 grid w-full gap-1 text-callout tabular-nums"
                            >
                              <span className="flex flex-wrap justify-between gap-x-1 text-ink">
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
          <GpChangeSummary
            change={compareGpScenario(first, second, original, visits)}
            recorded={recordedValid}
          />

          {adaptive && (
            <p className="mt-1 text-pretty text-body text-ink-muted">{outcome.statement}</p>
          )}
          {adaptive && outcome.switchAt !== null && (
            <div className="flex flex-wrap gap-2">
              {[outcome.switchAt - 1, outcome.switchAt]
                .filter((n) => n >= 0)
                .map((n) => (
                  <button
                    type="button"
                    className="inline-flex min-h-11 items-center rounded-control border border-line bg-surface px-3 text-callout font-medium text-ink-muted transition-colors duration-micro ease-ui focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink"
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
      {handoff && visits !== original && (
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line/70 pt-2 text-body text-ink-muted">
          <span>
            Showing {visits} {visits === 1 ? "visit" : "visits"}
            {recordedValid ? `, recorded ${original}` : ""}
          </span>
          <button
            type="button"
            className="min-h-11 rounded-xs font-medium text-ink-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            onClick={reset}
          >
            Reset to {original} {original === 1 ? "visit" : "visits"}
          </button>

          {handoff && outcome.first !== null && (
            <details key={ids.join("|")} className="group w-full">
              <summary className="flex min-h-11 cursor-pointer items-center gap-1.5 py-2 text-body font-medium text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
                Review full-year inputs
                <CaretDown
                  aria-hidden
                  className="size-4 shrink-0 transition-transform duration-micro ease-ui group-open:rotate-180 motion-reduce:transition-none"
                />
              </summary>
              <GpAnnualCounts care={care} onChange={changeCare} specialistOnly />
              <Review inputs={handoff.inputs} original={original} visits={visits} />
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

function Review({
  inputs: i,
  original,
  visits,
}: {
  inputs: AnnualRerunInputs;
  original: number;
  visits: number;
}) {
  return (
    <div className="space-y-1 text-body text-ink">
      <p>
        GP visits change from {original} to {visits}. Other inputs stay the same. Saving the
        original offer does not save this preview.
      </p>
      <p>
        Adults {i.adults ?? 1}, Children {i.children}
        {i.childAges?.length ? " (ages " + i.childAges.join(", ") + ")" : ""}
      </p>
      {i.ageYears !== undefined && <p>Member age {i.ageYears}</p>}
      {i.creditableCoverYears !== undefined && <p>Previous cover {i.creditableCoverYears} years</p>}
      <p>
        Specialist visits {i.specialistVisitsPerYear}, Admissions {i.admissionsPerYear}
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
