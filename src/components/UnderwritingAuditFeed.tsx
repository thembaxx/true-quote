"use client";

import { useId, useMemo, useState } from "react";
import type { UIMessage } from "ai";
import { CaretDown, Check, ShieldCheck, WarningCircle } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { Dots } from "@/components/ui/Dots";
import { readAuditCalls, type AuditCall } from "@/lib/audit-steps";
import { duration, ease, press, spring } from "@/lib/motion";

const STATE_LABEL: Record<AuditCall["state"], string> = {
  streaming: "Reading",
  running: "Reading",
  done: "Read",
  failed: "Failed",
};

/**
 * The rate-table work for one turn: one persistent surface from first call
 * to settled ledger. While it runs, the real tool calls and the figures they
 * were given show; once it settles, the row list collapses under the same
 * header by a grid-rows reveal, so the prose and deck below glide up
 * instead of jumping, and the toggle button never unmounts — keyboard focus
 * stays on it across expand and collapse with no focus choreography.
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
  const bodyId = useId();
  // Expanded while live and on failure (the footer explains the failure);
  // the person folds it away only once the read has settled.
  const expanded = active || failed || open;

  if (calls.length === 0 && !active) return null;

  const tableLabel = `${calls.length} source${calls.length === 1 ? "" : "s"}`;
  // The subtext counts only calls still in flight while active, and the
  // done/total split on failure — "N calls open" must not count calls that
  // already finished, and a failed read must not claim "Read N sources".
  const openCount = calls.filter(
    (call) => call.state === "streaming" || call.state === "running",
  ).length;
  const doneCount = calls.filter((call) => call.state === "done").length;
  const callLabel = (count: number) => `${count} call${count === 1 ? "" : "s"}`;
  const summary = failed
    ? "Rate table read did not finish"
    : finished
      ? `Read ${tableLabel}`
      : "Matching figures to their sources";

  return (
    <motion.section
      aria-label="How this was checked"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={spring.gentle}
      className="squircle relative w-full overflow-hidden rounded-card border border-line bg-shell px-5 py-4 shadow-rest"
    >
      <p role="status" aria-live="polite" className="sr-only">
        {summary}
      </p>

      <header className="relative flex items-center justify-between gap-3 py-1.5">
        <div className="flex min-w-0 items-center gap-2.5">
          {active ? (
            <Dots tone="verify" className="mt-0.5 shrink-0" />
          ) : (
            <ShieldCheck aria-hidden className="size-4 shrink-0 text-verify" weight="fill" />
          )}
          <div className="min-w-0">
            <p className="text-footnote font-semibold text-ink">
              {active
                ? "Matching figures to their sources"
                : failed
                  ? "Read did not finish"
                  : "How this was checked"}
            </p>
            {calls.length > 0 && (
              <p className="mt-0.5 text-caption tabular-nums text-ink-muted">
                {active
                  ? `${callLabel(openCount)} open`
                  : failed
                    ? `${doneCount} of ${callLabel(calls.length)} read`
                    : `Read ${tableLabel}`}
              </p>
            )}
          </div>
        </div>
        {finished && !failed && (
          <motion.button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-label={expanded ? "Collapse source detail" : "Expand source detail"}
            aria-expanded={expanded}
            aria-controls={bodyId}
            whileTap={press}
            transition={spring.snappy}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-control text-ink-muted transition-colors duration-short ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <CaretDown
              aria-hidden
              className={
                "size-4 transition-transform duration-short ease-ui " +
                (expanded ? "rotate-180" : "")
              }
            />
          </motion.button>
        )}
      </header>

      {/* Grid-rows reveal (.reveal): collapsing animates over 200ms, but
          while expanded the rows sit at 1fr, so calls appending mid-stream
          grow the feed instantly instead of a height spring chasing them. */}
      <div
        id={bodyId}
        inert={!expanded}
        aria-hidden={!expanded}
        className="reveal"
        data-open={expanded}
      >
        <div>
          <ol className="flex flex-col divide-y divide-line border-t border-line">
            {calls.length === 0 ? (
              <li className="flex items-start gap-3 py-3.5">
                <Dots tone="accent" className="mt-1 shrink-0" />
                <div>
                  <p className="text-callout text-ink">Reading your question</p>
                  <p className="mt-0.5 text-footnote text-ink-muted">
                    Matching it to the medical, insurance and credit source datasets.
                  </p>
                </div>
              </li>
            ) : (
              calls.map((call) => (
                <motion.li
                  key={call.id}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: duration.short, ease: ease.out }}
                  className="flex items-start gap-3 py-3"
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
                      <span className="shrink-0 rounded-md border border-line bg-inset px-2 py-0.5 text-caption font-medium text-ink-subtle">
                        {STATE_LABEL[call.state]}
                      </span>
                    </div>
                    {call.summary && (
                      <p className="mt-0.5 text-footnote tabular-nums text-ink-muted">
                        {call.summary}
                      </p>
                    )}
                  </div>
                </motion.li>
              ))
            )}
          </ol>

          {finished && !failed && (
            <footer className="flex items-start gap-1.5 pb-1 pt-2.5 text-footnote text-ink-subtle">
              <ShieldCheck
                aria-hidden
                className="mt-px size-3.5 shrink-0 text-verify"
                weight="fill"
              />
              <span>Indicative 2025 rates. No provider is contacted.</span>
            </footer>
          )}

          {failed && (
            <footer className="flex items-start gap-1.5 pb-1 pt-2.5 text-footnote text-ink-subtle">
              <WarningCircle
                aria-hidden
                className="mt-px size-3.5 shrink-0 text-warn"
                weight="fill"
              />
              <span>This check did not finish. Nothing from it is shown as a quote.</span>
            </footer>
          )}
        </div>
      </div>
    </motion.section>
  );
}
