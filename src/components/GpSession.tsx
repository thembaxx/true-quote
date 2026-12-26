"use client";

import {
  createContext,
  useContext,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { annualDraftFor, annualInputsForPair } from "./annual-request";
import {
  annualEligibility,
  gpRequestSchema,
  type AnnualRerunInputs,
  type GpRequest,
  type AnnualRerunRequest,
} from "@/lib/annual-handoff";
import { sendGpTelemetry } from "@/lib/gp-telemetry";
import { useIntake } from "./quote-context";
import { describeGpOutcome, offerSeriesLabel, resolveGpPair } from "@/lib/gp-comparison";
import type { InlineOffer } from "@/lib/inline-result";
import { GpAnnualCounts, GpCountSummary, GpPairPicker } from "./GpComparisonControls";
import { formatZar } from "@/lib/engine/money";
import { productSource } from "@/lib/categories";
import { useOfferDetail } from "./offer-detail-context";
import {
  completeScenario,
  createScenarioState,
  editScenario,
  gpScenarioKey,
  resetScenario,
  restoreScenario,
  submitScenario,
  validVisits,
  type ScenarioBaseline,
} from "@/lib/scenario-state";
import {
  usePersistLiveDraft,
  useScenarioDraft,
  liveDraftKey,
  readLiveDraft,
  ScenarioContext,
} from "./live/useLiveDraft";
import { MAX_SPECIALIST_VISITS } from "./GpComparisonControls";

interface Session {
  source: string;
  draft: GpRequest;
  /** The recorded pair and visit count for the current plan pair. */
  baseline: { ids: [string, string]; visits: number };
  ids: [string, string];
  visits: number;
  specialistVisits: number;
  setSpecialistVisits: (n: number) => void;
  setVisits: (n: number) => void;
  setPair: (ids: [string, string]) => void;
  reset: () => void;
  handoff?: { inputs: AnnualRerunInputs; submit: () => void; problem: string };
}

const Context = createContext<Session | null>(null);
export const useGpSession = () => useContext(Context);
const completed = "truequote:annual-result";

interface Props {
  children: ReactNode;
  turnId: string;
  offers: InlineOffer[];
  recorded: number;
  request?: GpRequest;
  inputs?: AnnualRerunInputs | null;
  send?: (request: AnnualRerunRequest) => boolean;
  enabled: boolean;
}

export function GpSession(props: Props) {
  if (!props.enabled || props.offers.length < 2) return <>{props.children}</>;
  return <ActiveSession key={props.turnId} {...props} />;
}

function ActiveSession({ turnId, offers, recorded, request, inputs, send, children }: Props) {
  const selectionKey = liveDraftKey(turnId, "gp-selection");
  const branch = useContext(ScenarioContext);
  const stored = useScenarioDraft(branch?.temporary ? null : selectionKey);
  const [ids, choose] = useState<[string, string]>(() => {
    const saved = stored?.ids as [string, string] | undefined;
    if (
      Array.isArray(saved) &&
      saved.length === 2 &&
      saved[0] !== saved[1] &&
      saved.every((id) => offers.some((o) => o.productId === id))
    )
      return saved;
    return request?.ids ?? [offers[0].productId, offers[1].productId ?? ""];
  });
  usePersistLiveDraft(selectionKey, { ids });
  const baseline = (pair: string[]): ScenarioBaseline => ({
    turnId,
    ids: pair,
    scope: "premium_plus_gp",
    inputs: { gpVisitsPerYear: recorded },
  });
  const load = (pair: string[]) => {
    const base = baseline(pair);
    return (
      (!branch?.temporary &&
        restoreScenario(
          readLiveDraft(gpScenarioKey(turnId, pair)),
          base,
          offers.map((o) => o.productId),
        )) ||
      createScenarioState(base)
    );
  };
  const [state, setState] = useState(() => load(ids));
  const visits = state.draft.gpVisitsPerYear;
  const pending = useRef<GpRequest | null>(null);
  const [specialistVisits, setSpecialistVisits] = useState(inputs?.specialistVisitsPerYear ?? 0);
  const specialistSource = inputs?.specialistVisitsPerYear ?? 0;
  const [previousSpecialistSource, setPreviousSpecialistSource] = useState(specialistSource);
  if (previousSpecialistSource !== specialistSource) {
    setPreviousSpecialistSource(specialistSource);
    setSpecialistVisits(specialistSource);
  }
  const [problem, setProblem] = useState("");
  // Journey telemetry: the first local edit starts the clock, submission stops
  // it, and the accepted receipt measures the run. Coarse counts and durations
  // only; the route revalidates and deterministic ids keep replays out.
  const { chatId } = useIntake();
  const firstEditAt = useRef<number | null>(null);
  const submittedAt = useRef<number | null>(null);
  const [lineage, setLineage] = useState({
    requestId: request?.requestId,
    revision: request?.revision ?? -1,
  });
  // `policy.rerun` is the request that created this turn, not its origin's
  // frozen lineage. The next request from this receipt is its child.
  if (request && request.requestId !== lineage.requestId) {
    setLineage({
      requestId: request.requestId,
      revision: Math.max(lineage.revision, request.revision),
    });
  }
  const revision = lineage.revision + 1;
  const journey = useCallback(
    (
      event: "submitted" | "completed" | "send-failed",
      requestId: string | undefined,
      extra: { visits: number; revision: number; editMs?: number; runMs?: number },
    ) => {
      // A handoff without its transported id has no event to join.
      if (!requestId) return;
      sendGpTelemetry({
        event,
        turnId,
        ...(chatId ? { chatId } : {}),
        requestId,
        ...extra,
      });
    },
    [turnId, chatId],
  );
  usePersistLiveDraft(gpScenarioKey(turnId, ids), { ...state });
  useEffect(() => {
    const accept = (event: Event) => {
      const parsed = gpRequestSchema.safeParse((event as CustomEvent<unknown>).detail);
      if (!parsed.success) return;
      const result = parsed.data;
      if (!result || result.source !== turnId || pending.current === null) return;
      const submitted = submittedAt.current;
      const submittedRequest = pending.current;
      if (
        result.requestId !== submittedRequest.requestId ||
        result.revision !== submittedRequest.revision ||
        result.visits !== submittedRequest.visits ||
        result.ids.some((id, index) => id !== submittedRequest.ids[index]) ||
        result.care.specialistVisitsPerYear !== submittedRequest.care.specialistVisitsPerYear ||
        result.care.gpVisitsPerYear !== submittedRequest.care.gpVisitsPerYear ||
        result.care.admissionsPerYear !== submittedRequest.care.admissionsPerYear ||
        result.care.chronicMonthlyZar !== submittedRequest.care.chronicMonthlyZar
      )
        return;
      setLineage((current) => ({
        ...current,
        revision: Math.max(current.revision, result.revision),
      }));
      setProblem("");
      journey("completed", submittedRequest.requestId, {
        visits: result.visits,
        revision: result.revision,
        ...(submitted !== null ? { runMs: Date.now() - submitted } : {}),
      });
      setState(
        (current) => completeScenario(current, { ...result, scope: "premium_plus_gp" }).state,
      );
      pending.current = null;
      submittedAt.current = null;
      firstEditAt.current = null;
    };
    window.addEventListener(completed, accept);
    return () => window.removeEventListener(completed, accept);
  }, [turnId, journey]);

  const preparedInputs = inputs ? annualInputsForPair(offers, ids, inputs) : null;
  const session: Session = {
    source: turnId,
    baseline: { ids: [...ids], visits: state.baseline.inputs.gpVisitsPerYear },
    ids,
    specialistVisits,
    visits,
    draft: {
      source: turnId,
      ids,
      visits,
      revision,
      requestId: request?.requestId ?? crypto.randomUUID(),
      care: {
        gpVisitsPerYear: visits,
        specialistVisitsPerYear: specialistVisits,
        ...(inputs?.chronicMonthlyZar !== undefined
          ? { chronicMonthlyZar: inputs.chronicMonthlyZar }
          : {}),
        admissionsPerYear: inputs?.admissionsPerYear ?? 0,
      },
    },
    setSpecialistVisits(n) {
      if (Number.isInteger(n) && n >= 0 && n <= MAX_SPECIALIST_VISITS) {
        pending.current = null;
        submittedAt.current = null;
        setSpecialistVisits(n);
        setProblem("");
      }
    },
    setPair(next) {
      if (
        next.length !== 2 ||
        next[0] === next[1] ||
        !next.every((id) => !id || offers.some((o) => o.productId === id))
      )
        return;
      pending.current = null;
      submittedAt.current = null;
      firstEditAt.current = null;
      // A discrete pair change must survive a hard reload even before the
      // trailed hook runs. Keep high-frequency visit edits on the debounced path.
      if (selectionKey && !branch?.temporary) {
        try {
          window.sessionStorage.setItem(selectionKey, JSON.stringify({ ids: next }));
        } catch {
          /* Storage is optional; the visible choice still applies. */
        }
        // Flush the previous pair even when selection changes within the debounce window.
        try {
          window.sessionStorage.setItem(gpScenarioKey(turnId, ids), JSON.stringify(state));
        } catch {
          /* Storage is optional. */
        }
      }
      setProblem("");
      choose(next);
      setSpecialistVisits(specialistSource);
      setState(load(next));
    },
    setVisits(n) {
      pending.current = null;
      submittedAt.current = null;
      if (!validVisits(n)) return;
      setProblem("");
      if (n !== state.draft.gpVisitsPerYear) firstEditAt.current ??= Date.now();
      setState((current) => editScenario(current, { gpVisitsPerYear: n }));
    },
    reset() {
      pending.current = null;
      submittedAt.current = null;
      firstEditAt.current = null;
      setState(resetScenario);
      setSpecialistVisits(inputs?.specialistVisitsPerYear ?? 0);
      setProblem("");
    },
    handoff:
      preparedInputs && send
        ? {
            inputs: {
              ...preparedInputs,
              gpVisitsPerYear: visits,
              specialistVisitsPerYear: specialistVisits,
            },
            problem,
            submit() {
              const [a, b] = ids;
              if (!a || !b || a === b || !validVisits(visits) || pending.current) return;
              const annualDraft = annualDraftFor(
                turnId,
                inputs!,
                ids,
                visits,
                specialistVisits,
                revision,
              );
              if (!annualDraft || !send(annualDraft)) {
                journey("send-failed", annualDraft?.requestId, {
                  visits,
                  revision,
                });
                setProblem("Unable to submit. Check your connection and try again.");
                return;
              }
              pending.current = annualDraft;
              submittedAt.current = Date.now();
              journey("submitted", annualDraft.requestId, {
                visits,
                revision,
                ...(firstEditAt.current !== null
                  ? { editMs: Date.now() - firstEditAt.current }
                  : {}),
              });
              setState(submitScenario);
            },
          }
        : undefined,
  };
  return <Context.Provider value={session}>{children}</Context.Provider>;
}

export function AnnualRequestButton() {
  const session = useGpSession();
  if (!session?.handoff || session.handoff.problem) return null;
  return (
    <button type="button" className="buttonprimary w-fit" onClick={session.handoff.submit}>
      Recalculate the full year
    </button>
  );
}

// A receipt describes only the pair actually requested, independent of the
// ranking and of any newer, unsent draft on the original turn.
export function AnnualResult({
  request,
  offers,
  count,
  inputs,
}: {
  request: GpRequest;
  offers: InlineOffer[];
  count?: number;
  inputs?: AnnualRerunInputs | null;
}) {
  const session = useGpSession();
  const { openOffer } = useOfferDetail();
  const draft = session?.draft ?? { ...request, ids: [...request.ids] as [string, string] };
  const ids = draft.ids;
  const visits = draft.visits;
  const specialistVisits = draft.care.specialistVisitsPerYear;
  const showControls = Boolean(inputs && session?.handoff);
  const pair = resolveGpPair(offers, { firstId: request.ids[0], secondId: request.ids[1] });
  const available =
    pair.ok && count === request.visits && pair.pair.every((o) => o.annualTotalZar !== undefined);
  useEffect(() => {
    if (available) window.dispatchEvent(new CustomEvent(completed, { detail: request }));
  }, [request, available]);
  const eligibility = annualEligibility(offers, request.ids);
  return (
    <section className="space-y-2 text-body" aria-label="Recalculated year">
      <p>
        Full year at {request.visits} GP visits. This includes other care in your recorded
        assumptions. Your original shortlist is unchanged.
      </p>
      {available && pair.ok ? (
        <>
          {pair.pair.map((o) => (
            <p key={o.productId}>
              <strong>{offerSeriesLabel(o)}</strong>,{" "}
              <button
                type="button"
                onClick={() =>
                  openOffer({
                    ...o,
                    source: productSource(o.category, o.productId),
                    sharedMorph: false,
                    instant: true,
                  })
                }
                className="inline-flex min-h-11 items-center rounded-mini text-body font-semibold text-accent underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                View conditions
              </button>
              , {formatZar(o.annualTotalZar!)} per year
            </p>
          ))}
          <OrderNote pair={pair.pair} count={request.visits} />
        </>
      ) : (
        <p role="status">
          {eligibility === "outside-results"
            ? "A requested plan is outside the returned results."
            : "The requested comparison is unavailable."}{" "}
          Review the original or choose another pair.
        </p>
      )}
      {inputs ? (
        <>
          {showControls && (
            <>
              <GpPairPicker
                ids={ids}
                offers={offers}
                onChange={(next) => session?.setPair(next)}
                legend="Full recalculation pair"
              />
              <GpAnnualCounts
                care={{
                  visits,
                  specialistVisits,
                  chronicMonthlyZar: draft.care.chronicMonthlyZar ?? 0,
                  admissionsPerYear: draft.care.admissionsPerYear,
                }}
                onChange={(next) => {
                  session?.setVisits(next.visits);
                  session?.setSpecialistVisits(next.specialistVisits);
                }}
              />
              <p className="text-caption text-ink-muted">
                <GpCountSummary
                  as="span"
                  care={{
                    visits,
                    specialistVisits,
                    chronicMonthlyZar: draft.care.chronicMonthlyZar ?? 0,
                    admissionsPerYear: draft.care.admissionsPerYear,
                  }}
                />{" "}
                · prepares a new comparison
              </p>
            </>
          )}
        </>
      ) : null}
      {inputs && session?.handoff && !session.handoff.problem ? <AnnualRequestButton /> : null}
      {inputs ? (
        <p className="text-caption text-ink-muted">
          You will review the complete household, previous claims and affordability profile first.
        </p>
      ) : null}
      {inputs && session?.handoff?.problem ? (
        <p className="text-body text-catch" role="alert">
          {session.handoff.problem}
        </p>
      ) : null}
      <a
        className="inline-flex min-h-11 items-center text-ink underline underline-offset-4"
        href={"#answer-" + request.source}
      >
        Review original comparison
      </a>
    </section>
  );
}

function OrderNote({
  pair: [a, b],
  count,
}: {
  pair: readonly [InlineOffer, InlineOffer];
  count: number;
}) {
  const preview = describeGpOutcome(a, b, count);
  if (
    preview.first === null ||
    preview.second === null ||
    a.annualTotalZar === undefined ||
    b.annualTotalZar === undefined
  )
    return null;
  if (Math.sign(preview.first - preview.second) === Math.sign(a.annualTotalZar - b.annualTotalZar))
    return null;
  return (
    <p>
      The order differs from premiums plus GP visits alone. Compare the full expected care costs
      before deciding.
    </p>
  );
}
