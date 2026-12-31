"use client";
import { useMemo, useState, useSyncExternalStore } from "react";
import type { UIMessage } from "ai";
import { focusOf } from "@/lib/presentation";
import { evidenceFor } from "@/lib/focused-evidence";
import { readRand } from "@/lib/entry-values";
import { formatZar, toCents } from "@/lib/engine/money";
import { useReading } from "./ReadingPreferences";
import { productLabel } from "@/lib/categories";
const event = "truequote:working";
const listen = (cb: () => void) => {
  window.addEventListener(event, cb);
  return () => window.removeEventListener(event, cb);
};
const empty = { limit: "", previous: "", changed: false };
const values = new Map<string, typeof empty>();
export function useWorkingLimit(key?: string) {
  const state = useSyncExternalStore(
    listen,
    () => (key && values.get(key)) || empty,
    () => empty,
  );
  function write(next: typeof empty) {
    if (!key) return;
    values.set(key, next);
    window.dispatchEvent(new Event(event));
  }
  return {
    ...state,
    apply: (limit: string) => write({ previous: state.limit, limit, changed: true }),
    undo: () => write({ previous: "", limit: state.previous, changed: false }),
  };
}
/** One readout, kept outside the dismissible options drawer by BudgetFeedback. */
export function LimitInsight({
  offers,
  scope,
}: {
  offers: import("@/lib/inline-result").InlineOffer[];
  scope?: string;
}) {
  const work = useWorkingLimit(scope);
  if (!work.limit) return null;
  const cap = toCents(Number(work.limit));
  const fit = offers.filter((o) => toCents(o.monthlyZar) <= cap);
  const previousLimit = readRand(work.previous);
  const previousFit =
    previousLimit === null
      ? null
      : offers.filter((o) => toCents(o.monthlyZar) <= toCents(previousLimit)).length;
  return (
    <section key={work.limit} className="working-change space-y-3" aria-label="Budget change">
      <div role="status" className="space-y-2">
        <h4 className="text-body font-semibold">
          Monthly limit
          {work.changed && previousLimit !== null ? (
            <>
              : {formatZar(previousLimit)} → {formatZar(Number(work.limit))}
            </>
          ) : (
            <>: {formatZar(Number(work.limit))}</>
          )}
        </h4>
        {work.changed && (
          <p className="text-callout text-ink-muted">
            {previousLimit === null || previousFit === offers.length
              ? `Before this limit, all ${offers.length} monthly payments were included.`
              : `Before this limit, ${previousFit} of ${offers.length} monthly payments fit.`}
          </p>
        )}
        <p>
          {fit.length} of {offers.length} monthly payments fit {formatZar(Number(work.limit))}.
        </p>
        <p className="text-catch">
          Monthly payments only. The limit does not change provider prices. Separate charges may
          still apply.
        </p>
      </div>
      <details>
        <summary className="min-h-11 cursor-pointer py-2 font-medium text-ink">
          Check each gap
        </summary>
        <div className="space-y-3 pt-2">
          {offers.map((o) => (
            <div key={o.productId} className="space-y-0.5">
              <strong>
                {o.provider}, {o.name}
              </strong>
              <p className="text-catch">{o.finePrintCatch}</p>
              <p>
                {formatZar(Math.abs(cap - toCents(o.monthlyZar)) / 100)}{" "}
                {cap < toCents(o.monthlyZar) ? "over" : "left"}
              </p>
            </div>
          ))}
        </div>
      </details>
      <button type="button" className={action} onClick={() => work.apply("")}>
        Clear limit
      </button>
      {work.changed && (
        <button type="button" className={action} onClick={work.undo}>
          Undo
        </button>
      )}
    </section>
  );
}
const action = "min-h-11 px-2 text-left font-medium text-ink";
type ComposerHistory = {
  chatId: string;
  history: UIMessage[];
  halted?: ReadonlySet<string>;
};

/** Survives closing the options drawer, without duplicating the readout in tools. */
export function BudgetFeedback({ chatId, history, halted }: ComposerHistory) {
  const source = useMemo(
    () => [...history].reverse().find((m) => m.role === "assistant" && !focusOf(m)),
    [history],
  );
  const info = useMemo(
    () => (source && !halted?.has(source.id) ? evidenceFor(source) : null),
    [source, halted],
  );
  if (!source || !info?.comparable) return null;
  return (
    <div className="w-full px-2 text-ink">
      <LimitInsight scope={`truequote.canvas.${chatId}.${source.id}`} offers={info.offers} />
    </div>
  );
}

export default function WorkingArea({
  chatId,
  history,
  halted,
  fill,
}: ComposerHistory & {
  fill: (t: string) => void;
}) {
  const source = useMemo(
    () => [...history].reverse().find((m) => m.role === "assistant" && !focusOf(m)),
    [history],
  );
  const info = useMemo(
    () => (source && !halted?.has(source.id) ? evidenceFor(source) : null),
    [source, halted],
  );
  const [open, expand] = useState(false);
  const { copy } = useReading();
  const scope = "truequote.canvas." + chatId + "." + source?.id;
  const working = useWorkingLimit(scope);
  const [draft, edit] = useState(working.limit);
  const [draftLimit, setDraftLimit] = useState(working.limit);
  if (draftLimit !== working.limit) {
    // Reset the open editor after a shared Clear or Undo restores another limit.
    setDraftLimit(working.limit);
    edit(working.limit);
  }
  if (!source || !info?.comparable) return null;
  const offers = info.offers;
  const n = readRand(draft);
  const matches = (limit: number) =>
    offers.filter((o) => toCents(o.monthlyZar) <= toCents(limit)).length;
  return (
    <div
      className={
        open || working.limit ? "basis-full rounded-input bg-inset px-2 text-ink" : "ml-auto"
      }
    >
      <button
        aria-label={open ? "Close monthly budget" : "Adjust monthly budget"}
        aria-expanded={open}
        type="button"
        className={action}
        onClick={() => {
          edit(working.limit);
          expand(!open);
        }}
      >
        {open ? "Collapse" : working.limit ? formatZar(Number(working.limit)) : "Adjust"}{" "}
        {open ? "−" : "+"}
      </button>
      {open && (
        <div className="max-h-[min(32dvh,18rem)] space-y-2 overflow-y-auto pb-2">
          <strong>
            {productLabel(offers[0].category, offers[0].productId)}, {offers.length} options
          </strong>
          <p>{info.chips.map((c) => c.label).join(", ")}</p>
          <p className="text-catch">
            Monthly payments only. Check separate charges before choosing.
          </p>
          <label>
            {copy.budget} (R)
            <input
              className="block min-h-11 w-full rounded-input border border-line-strong bg-shell px-3 tabular-nums"
              inputMode="decimal"
              value={draft}
              onChange={(e) => edit(e.target.value)}
            />
          </label>
          <p role="status">
            {n === null
              ? draft
                ? "Enter a complete rand amount."
                : "Enter a limit to preview affordability."
              : matches(n) +
                " of " +
                offers.length +
                " fit" +
                (working.limit ? ", previously " + matches(Number(working.limit)) : "")}
          </p>
          <div className="flex flex-wrap">
            <button
              type="button"
              className={action}
              disabled={!!draft && n === null}
              onClick={() => {
                working.apply(n === null ? "" : String(n));
                expand(false);
              }}
            >
              {draft ? "Use in this answer" : "Clear limit"}
            </button>
            {!working.limit && working.changed && readRand(working.previous) !== null && (
              <button
                type="button"
                className={action}
                onClick={() => {
                  edit(working.previous);
                  working.undo();
                }}
              >
                Undo
              </button>
            )}
            {offers.length > 1 && (
              <button
                type="button"
                className={action}
                onClick={() => {
                  expand(false);
                  window.dispatchEvent(new CustomEvent("truequote:canvas", { detail: source.id }));
                }}
              >
                {copy.compare}
              </button>
            )}
            {[8, 12, 13].map((i) => (
              <button
                type="button"
                className={action}
                key={i}
                onClick={() => {
                  expand(false);
                  fill(copy.commands[i]);
                }}
              >
                {copy.commands[i]}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
