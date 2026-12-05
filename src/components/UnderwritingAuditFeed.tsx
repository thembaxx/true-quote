"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { UIMessage } from "ai";
import { CaretDown, ShieldCheck, WarningCircle } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { Dots } from "@/components/ui/Dots";
import { readAuditCalls, type AuditCall } from "@/lib/audit-steps";
import { ease } from "@/lib/motion";

const STATE_LABEL: Record<AuditCall["state"], string> = {
  streaming: "Reading",
  running: "Reading",
  done: "Read",
  failed: "Failed",
};

/**
 * The rate-table work for one turn. While it runs, the real tool calls and the
 * figures they were given; once it settles, one line with the measured time
 * and a chevron back into the detail. No scripted progress and no sweep.
 */
export function UnderwritingAuditFeed({
  message,
  streaming = true,
}: {
  message: UIMessage | null;
  streaming?: boolean;
}) {
  const calls = useMemo(() => readAuditCalls(message), [message]);
  const finished = calls.length > 0 && calls.every((call) => call.state === "done");
  const failed = calls.some((call) => call.state === "failed");
  const active = streaming && !finished && !failed;
  const [open, setOpen] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const startedAt = useRef(0);

  useEffect(() => {
    startedAt.current = Date.now();
  }, []);

  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => setElapsedMs(Date.now() - startedAt.current), 100);
    return () => window.clearInterval(timer);
  }, [active]);

  if (calls.length === 0 && !active) return null;

  const seconds = elapsedMs > 0 ? (elapsedMs / 1000).toFixed(1) : null;
  const tableLabel = `${calls.length} rate table${calls.length === 1 ? "" : "s"}`;
  const summary = failed
    ? "Rate table read did not finish"
    : finished
      ? `Read ${tableLabel}${seconds ? ` in ${seconds}s` : ""}`
      : "Reading the rate tables";

  if (finished && !open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-11 w-fit items-center gap-2 rounded-full px-1 text-footnote text-ink-muted transition-colors duration-short hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <ShieldCheck aria-hidden className="size-4 text-verify" weight="fill" />
        <span>{summary}</span>
        <CaretDown aria-hidden className="size-3.5 text-ink-subtle" />
      </button>
    );
  }

  return (
    <motion.section
      aria-label="Rate table read"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: ease.out }}
      className="w-full overflow-hidden rounded-card border border-line bg-surface shadow-rest"
    >
      <p role="status" aria-live="polite" className="sr-only">
        {summary}
      </p>

      <header className="flex items-center justify-between gap-3 border-b border-line/70 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          {active ? (
            <Dots tone="verify" className="mt-0.5 shrink-0" />
          ) : (
            <ShieldCheck aria-hidden className="size-4 shrink-0 text-verify" weight="fill" />
          )}
          <div className="min-w-0">
            <p className="text-footnote font-semibold text-ink">
              {active ? "Reading the rate tables" : failed ? "Read did not finish" : "Rate tables read"}
            </p>
            {active && calls.length > 0 && (
              <p className="mt-0.5 text-caption text-ink-muted">
                {calls.length} call{calls.length === 1 ? "" : "s"} open
              </p>
            )}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {seconds && <span className="figure text-caption text-ink-subtle">{seconds}s</span>}
          {!active && (
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Collapse rate table detail"
              className="inline-flex size-11 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <CaretDown aria-hidden className="size-4 rotate-180" />
            </button>
          )}
        </div>
      </header>

      <AnimatePresence initial={false}>
        <motion.ol
          key="calls"
          initial={false}
          className="flex flex-col divide-y divide-line/70"
        >
          {calls.length === 0 ? (
            <li className="flex items-start gap-3 px-4 py-3.5">
              <span aria-hidden className="mt-1.5 size-1.5 rounded-full bg-accent" />
              <div>
                <p className="text-callout text-ink">Reading your question</p>
                <p className="mt-0.5 text-caption text-ink-muted">
                  Matching it to the medical, insurance and credit rate tables.
                </p>
              </div>
            </li>
          ) : (
            calls.map((call) => (
              <li key={call.id} className="flex items-start gap-3 px-4 py-3.5">
                <span
                  aria-hidden
                  className={`mt-1.5 size-1.5 shrink-0 rounded-full ${
                    call.state === "failed" ? "bg-warn" : call.state === "done" ? "bg-verify" : "bg-accent"
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="text-callout font-medium text-ink">{call.title}</p>
                    <span className="shrink-0 font-mono text-micro uppercase text-ink-subtle">
                      {STATE_LABEL[call.state]}
                    </span>
                  </div>
                  {call.summary && (
                    <p className="mt-0.5 font-mono text-caption tabular-nums text-ink-muted">{call.summary}</p>
                  )}
                </div>
              </li>
            ))
          )}
        </motion.ol>
      </AnimatePresence>

      <footer className="flex items-start gap-1.5 border-t border-line/70 px-4 py-2.5 text-caption text-ink-subtle">
        {failed ? (
          <>
            <WarningCircle aria-hidden className="mt-px size-3.5 shrink-0 text-warn" weight="fill" />
            <span>This check did not finish. Nothing from it is shown as a quote.</span>
          </>
        ) : (
          <>
            <ShieldCheck aria-hidden className="mt-px size-3.5 shrink-0 text-verify" />
            <span>Every figure is re-derived from the tool result before a quote can be locked.</span>
          </>
        )}
      </footer>
    </motion.section>
  );
}
