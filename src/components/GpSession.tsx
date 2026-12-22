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
import { annualEligibility, type AnnualRerunInputs, type GpRequest } from "@/lib/annual-handoff";
import { sendGpTelemetry } from "@/lib/gp-telemetry";
import { useIntake } from "./quote-context";
import { describeGpOutcome, offerSeriesLabel, resolveGpPair } from "@/lib/gp-comparison";
import type { InlineOffer } from "@/lib/inline-result";
import { formatZar } from "@/lib/engine/money";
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

interface Session {
  ids: string[];
  visits: number;
  setVisits: (n: number) => void;
  setPair: (ids: string[]) => void;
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
  send?: (request: GpRequest) => boolean;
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
  const [ids, choose] = useState<string[]>(() => {
    const saved = stored?.ids;
    if (
      Array.isArray(saved) &&
      saved.length === 2 &&
      saved[0] !== saved[1] &&
      saved.every((id) => offers.some((o) => o.productId === id))
    )
      return saved;
    return request?.ids ?? [offers[0].productId, offers.length === 2 ? offers[1].productId : ""];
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
  const pending = useRef<string | null>(null);
  const ready = !!send;
  useEffect(() => {
    if (ready) pending.current = null;
  }, [ready]);
  const [problem, setProblem] = useState("");
  // Journey telemetry: the first local edit starts the clock, submission stops
  // it, and the accepted receipt measures the run. Coarse counts and durations
  // only; the route revalidates and deterministic ids keep replays out.
  const { chatId } = useIntake();
  const firstEditAt = useRef<number | null>(null);
  const submittedAt = useRef<number | null>(null);
  const journey = useCallback(
    (
      event: "submitted" | "completed" | "send-failed",
      requestId: string,
      extra: { visits: number; revision: number; editMs?: number; runMs?: number },
    ) => {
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
      const result = (event as CustomEvent<GpRequest>).detail;
      if (!result || result.source !== turnId || result.requestId !== pending.current) return;
      const submitted = submittedAt.current;
      journey("completed", result.requestId, {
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
  const visits = state.draft.gpVisitsPerYear;
  const session: Session = {
    ids,
    visits,
    setPair(next) {
      if (
        next.length !== 2 ||
        next[0] === next[1] ||
        !next.every((id) => !id || offers.some((o) => o.productId === id))
      )
        return;
      pending.current = null;
      // A new pair starts a new scenario: the edit clock and the run clock reset.
      firstEditAt.current = null;
      submittedAt.current = null;
      // Flush the previous pair even when selection changes within the debounce window.
      if (!branch?.temporary) {
        try {
          window.sessionStorage.setItem(gpScenarioKey(turnId, ids), JSON.stringify(state));
        } catch {
          /* Storage is optional. */
        }
      }
      choose(next);
      setState(load(next));
      setProblem("");
    },
    setVisits(n) {
      if (!validVisits(n)) return;
      if (n !== state.draft.gpVisitsPerYear) firstEditAt.current ??= Date.now();
      setState((current) => editScenario(current, { gpVisitsPerYear: n }));
    },
    reset() {
      pending.current = null;
      firstEditAt.current = null;
      setState(resetScenario);
      setProblem("");
    },
    handoff:
      inputs && send
        ? {
            inputs,
            problem,
            submit() {
              const [a, b] = ids;
              if (!a || !b || a === b || !validVisits(visits) || pending.current) return;
              const requestId = crypto.randomUUID();
              if (
                !send({ source: turnId, ids: [a, b], visits, revision: state.revision, requestId })
              ) {
                journey("send-failed", requestId, { visits, revision: state.revision });
                setProblem("Unable to submit. Check your connection and try again.");
                return;
              }
              pending.current = requestId;
              submittedAt.current = Date.now();
              journey("submitted", requestId, {
                visits,
                revision: state.revision,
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

// A receipt describes only the pair actually requested, independent of the
// ranking and of any newer, unsent draft on the original turn.
export function AnnualResult({
  request,
  offers,
  count,
}: {
  request: GpRequest;
  offers: InlineOffer[];
  count?: number;
}) {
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
              <strong>{offerSeriesLabel(o)}</strong> ·{" "}
              <span className="text-catch">{o.finePrintCatch}</span> ·{" "}
              {formatZar(o.annualTotalZar!)} per year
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
