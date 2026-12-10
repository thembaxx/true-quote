"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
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
  const sectionId = useId();
  // Expanding swaps the button for a section (and collapsing swaps back), which would drop
  // keyboard focus to <body>. A pending-focus flag set only by the toggle clicks moves
  // focus to the counterpart control once it mounts — never unsolicited when a turn ends.
  const expandRef = useRef<HTMLButtonElement>(null);
  const collapseRef = useRef<HTMLButtonElement>(null);
  const pendingFocus = useRef<"expand" | "collapse" | null>(null);
  useEffect(() => {
    if (pendingFocus.current === "collapse" && open && finished) {
      collapseRef.current?.focus();
      pendingFocus.current = null;
    } else if (pendingFocus.current === "expand" && !open) {
      expandRef.current?.focus();
      pendingFocus.current = null;
    }
  }, [open, finished]);

  if (calls.length === 0 && !active) return null;

  const tableLabel = `${calls.length} source${calls.length === 1 ? "" : "s"}`;
  const summary = failed
    ? "Rate table read did not finish"
    : finished
      ? `Read ${tableLabel}`
      : "Matching figures to their sources";

  return (
    <AnimatePresence mode="popLayout" initial={false}>
      {finished && !open ? (
        <motion.button
          key="audit-collapsed"
          ref={expandRef}
          type="button"
          onClick={() => {
            pendingFocus.current = "collapse";
            setOpen(true);
          }}
          aria-expanded={false}
          aria-controls={sectionId}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          whileTap={press}
          transition={spring.snappy}
          className="inline-flex min-h-11 w-fit items-center gap-2 rounded-full border border-line/60 bg-shell px-4 text-footnote text-ink-muted shadow-link-widget transition-colors duration-short hover:border-edge hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <ShieldCheck aria-hidden className="size-4 text-verify" weight="fill" />
          <span className="tabular-nums">How this was checked · {tableLabel}</span>
          <CaretDown aria-hidden className="size-3.5 text-ink-subtle" />
        </motion.button>
      ) : (
        <motion.section
          key="audit-expanded"
          id={sectionId}
          aria-label="How this was checked"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={spring.gentle}
          className="squircle relative w-full overflow-hidden rounded-sheet border border-line/60 bg-shell p-4 shadow-link-widget"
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

          <header className="relative flex items-center justify-between gap-3 py-2">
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
                {active && calls.length > 0 && (
                  <p className="mt-0.5 text-caption tabular-nums text-ink-muted">
                    {calls.length} call{calls.length === 1 ? "" : "s"} open
                  </p>
                )}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {!active && (
                <motion.button
                  ref={collapseRef}
                  type="button"
                  onClick={() => {
                    pendingFocus.current = "expand";
                    setOpen(false);
                  }}
                  aria-label="Collapse source detail"
                  aria-expanded={true}
                  aria-controls={sectionId}
                  whileTap={press}
                  transition={spring.snappy}
                  className="inline-flex size-11 items-center justify-center rounded-control text-ink-muted transition-colors hover:bg-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <CaretDown aria-hidden className="size-4 rotate-180" />
                </motion.button>
              )}
            </div>
          </header>

          <ol className="flex flex-col divide-y divide-line/70">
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
                  transition={{ duration: 0.2, ease: ease.out }}
                  className="flex items-start gap-3 py-3.5"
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
                      <span className="shrink-0 text-caption text-ink-subtle">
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
        </motion.section>
      )}
    </AnimatePresence>
  );
}
