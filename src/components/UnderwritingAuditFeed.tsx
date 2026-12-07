"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { UIMessage } from "ai";
import { CaretDown, Check, ShieldCheck, WarningCircle } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { Dots } from "@/components/ui/Dots";
import { readAuditCalls, type AuditCall } from "@/lib/audit-steps";
import { ease, press, spring } from "@/lib/motion";

const STATE_LABEL: Record<AuditCall["state"], string> = {
  streaming: "Reading",
  running: "Reading",
  done: "Read",
  failed: "Failed",
};

/**
 * The rate-table work for one turn. While it runs, the real tool calls and the
 * figures they were given; once it settles, a clean toggleable ledger with the
 * measured time.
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
    if (!active) return;
    startedAt.current = Date.now();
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

  return (
    <AnimatePresence mode="wait" initial={false}>
      {finished && !open ? (
        <motion.button
          key="audit-collapsed"
          type="button"
          onClick={() => setOpen(true)}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          whileTap={press}
          transition={spring.snappy}
          className="inline-flex min-h-11 w-fit items-center gap-2 rounded-control border border-line bg-surface px-3 text-footnote text-ink-muted transition-colors duration-short hover:border-edge hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <ShieldCheck aria-hidden className="size-4 text-verify" weight="fill" />
          <span className="tabular-nums">{summary}</span>
          <CaretDown aria-hidden className="size-3.5 text-ink-subtle" />
        </motion.button>
      ) : (
        <motion.section
          key="audit-expanded"
          aria-label="Rate table read"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={spring.gentle}
          className="relative w-full overflow-hidden rounded-card border border-line bg-surface"
        >
          {active && (
            <span
              aria-hidden
              className="audit-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-accent/10 to-transparent"
            />
          )}
          <p role="status" aria-live="polite" className="sr-only">
            {summary}
          </p>

          <header className="relative flex items-center justify-between gap-3 border-b border-line px-4 py-3.5">
            <div className="flex min-w-0 items-center gap-2.5">
              {active ? (
                <Dots tone="verify" className="mt-0.5 shrink-0" />
              ) : (
                <ShieldCheck aria-hidden className="size-4 shrink-0 text-verify" weight="fill" />
              )}
              <div className="min-w-0">
                <p className="text-footnote font-semibold text-ink">
                  {active
                    ? "Reading the rate tables"
                    : failed
                      ? "Read did not finish"
                      : "Rate tables read"}
                </p>
                {active && calls.length > 0 && (
                  <p className="mt-0.5 text-caption tabular-nums text-ink-muted">
                    {calls.length} call{calls.length === 1 ? "" : "s"} open
                  </p>
                )}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {seconds && <span className="figure text-caption tabular-nums text-ink-subtle">{seconds}s</span>}
              {!active && (
                <motion.button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Collapse rate table detail"
                  whileTap={press}
                  transition={spring.snappy}
                  className="inline-flex size-11 items-center justify-center rounded-control text-ink-muted transition-colors hover:bg-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <CaretDown aria-hidden className="size-4 rotate-180" />
                </motion.button>
              )}
            </div>
          </header>

          <ol className="flex flex-col divide-y divide-line/60">
            {calls.length === 0 ? (
              <li className="flex items-start gap-3 px-4 py-3.5">
                <Dots tone="accent" className="mt-1 shrink-0" />
                <div>
                  <p className="text-callout text-ink">Reading your question</p>
                  <p className="mt-0.5 text-caption text-ink-muted">
                    Matching it to the medical, insurance and credit rate tables.
                  </p>
                </div>
              </li>
            ) : (
              calls.map((call, idx) => (
                <motion.li
                  key={call.id}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.2, delay: Math.min(idx, 5) * 0.04, ease: ease.out }}
                  className="flex items-start gap-3 px-4 py-3.5"
                >
                  <span className="mt-0.5 shrink-0">
                    {call.state === "failed" ? (
                      <WarningCircle aria-hidden className="size-4 text-warn" weight="fill" />
                    ) : call.state === "done" ? (
                      <Check aria-hidden className="size-4 text-verify" weight="bold" />
                    ) : (
                      <Dots tone="accent" className="mt-1" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="text-callout font-medium text-ink">{call.title}</p>
                      <span className="shrink-0 font-mono text-micro uppercase text-ink-subtle">
                        {STATE_LABEL[call.state]}
                      </span>
                    </div>
                    {call.summary && (
                      <p className="mt-0.5 font-mono text-caption tabular-nums text-ink-muted">
                        {call.summary}
                      </p>
                    )}
                  </div>
                </motion.li>
              ))
            )}
          </ol>

          <footer className="flex items-start gap-1.5 border-t border-line/60 bg-canvas-deep/30 px-4 py-2.5 text-caption text-ink-subtle">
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
      )}
    </AnimatePresence>
  );
}
