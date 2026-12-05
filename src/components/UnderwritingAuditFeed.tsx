"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { UIMessage } from "ai";
import { ShieldCheck, WarningCircle } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { AuditStepRow, type AuditRowState } from "@/components/audit/AuditStepRow";
import { WAITING_STEPS, readAuditCalls, type AuditCall } from "@/lib/audit-steps";

const EASE = [0.32, 0.72, 0, 1] as const;

const STATE_LABEL: Record<AuditCall["state"], string> = {
  streaming: "Reading inputs",
  running: "Checking",
  done: "Checked",
  failed: "Failed",
};

function rowState(call: AuditCall, index: number): AuditRowState {
  if (call.state === "done") return "done";
  if (call.state === "failed") return index === 0 ? "failed" : "pending";
  return index === 0 ? "active" : "pending";
}

/**
 * The working notes for a turn: which rate tables are being read and with what figures.
 * A tool call appears as its input streams in, so the Rand amounts are the values the
 * model is actually sending, not a scripted walk-through.
 */
export function UnderwritingAuditFeed({ message }: { message: UIMessage | null }) {
  const calls = useMemo(() => readAuditCalls(message), [message]);
  const finished = calls.length > 0 && calls.every((call) => call.state === "done");
  const failed = calls.some((call) => call.state === "failed");

  const startedAt = useRef(0);
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    startedAt.current = Date.now();
  }, []);

  useEffect(() => {
    if (finished || failed) return;
    const timer = window.setInterval(() => setElapsedMs(Date.now() - startedAt.current), 100);
    return () => window.clearInterval(timer);
  }, [finished, failed]);

  const single = calls.length === 1 ? calls[0] : null;
  const title = single
    ? single.title
    : calls.length > 1
      ? "Working through the quote"
      : "Reading your question";
  const announcement =
    calls.length === 0
      ? "Reading your question"
      : failed
        ? "A rate check failed"
        : finished
          ? "Rate tables checked"
          : calls.some((call) => call.state === "running")
            ? "Checking the rate tables"
            : "Reading the search inputs";

  return (
    <motion.section
      aria-label="Rate table check in progress"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: EASE }}
      className="paper relative w-full overflow-hidden rounded-[1.15rem] border border-line shadow-[0_1px_2px_rgb(22_21_15/0.04)]"
    >
      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>

      <span aria-hidden className="absolute inset-x-0 top-0 h-[2px] overflow-hidden bg-line/60">
        {finished ? (
          <span className="block h-full bg-verify/70" />
        ) : failed ? (
          <span className="block h-full bg-warn/70" />
        ) : (
          <span className="audit-sweep block h-full w-1/4 bg-verify/60" />
        )}
      </span>

      <header className="flex items-start justify-between gap-3 border-b border-line/70 px-4 py-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <span className="relative mt-1 flex size-2 shrink-0">
            {!finished && !failed && (
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-verify/60" />
            )}
            <span
              className={`relative inline-flex size-2 rounded-full ${failed ? "bg-warn" : "bg-verify"}`}
            />
          </span>
          <div className="min-w-0">
            <p className="eyebrow text-ink-subtle">Rate table check</p>
            <h2 className="mt-1 text-title font-semibold tracking-[-0.015em] text-ink">{title}</h2>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 text-caption">
          {single && <span className="hidden text-ink-muted sm:inline">{STATE_LABEL[single.state]}</span>}
          <span className="font-mono tabular-nums text-ink-subtle">
            {(elapsedMs / 1000).toFixed(1)}s
          </span>
        </div>
      </header>

      <div className="flex flex-col gap-4 px-4 py-3.5">
        {calls.length === 0 ? (
          <ol className="flex flex-col gap-3">
            {WAITING_STEPS.map((step, index) => (
              <AuditStepRow
                key={step.id}
                step={step}
                state={index === 0 ? "active" : "pending"}
                index={index}
              />
            ))}
          </ol>
        ) : (
          calls.map((call, callIndex) => (
            <div
              key={call.id}
              className={callIndex > 0 ? "border-t border-line/60 pt-4" : undefined}
            >
              {calls.length > 1 && (
                <div className="mb-2 flex items-baseline justify-between gap-3">
                  <p className="text-title font-semibold tracking-[-0.015em] text-ink">{call.title}</p>
                  <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-subtle">
                    {STATE_LABEL[call.state]}
                  </span>
                </div>
              )}

              {call.summary && (
                <p className="mb-2.5 font-mono text-caption tabular-nums text-ink-muted">
                  {call.summary}
                </p>
              )}

              <ol className="flex flex-col gap-3">
                {call.steps.map((step, index) => (
                  <AuditStepRow key={step.id} step={step} state={rowState(call, index)} index={index} />
                ))}
              </ol>
            </div>
          ))
        )}
      </div>

      <footer className="flex items-start gap-1.5 border-t border-line/60 px-4 py-2.5 text-caption text-ink-subtle">
        {failed ? (
          <>
            <WarningCircle aria-hidden className="mt-px size-3.5 shrink-0 text-warn" />
            <span>This check did not finish. Nothing from it is shown as a quote.</span>
          </>
        ) : finished ? (
          <>
            <ShieldCheck aria-hidden className="mt-px size-3.5 shrink-0 text-verify" />
            <span>Checked against the 2025 rate tables. Every figure is re-derived before a lock.</span>
          </>
        ) : (
          <>
            <ShieldCheck aria-hidden className="mt-px size-3.5 shrink-0 text-verify" />
            <span>Indicative 2025 rates. No broker is contacted.</span>
          </>
        )}
      </footer>
    </motion.section>
  );
}
