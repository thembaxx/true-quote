"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, SealCheck } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { press, spring } from "@/lib/motion";

/**
 * The receipt: the same object everywhere True Quote records a decision.
 * A verified seal stamps in, the reference sits in mono with a copy action,
 * and the barcode ties it to the desk proof and the PDF schedule.
 */
export function Receipt({
  reference,
  issuedAt,
  stamped = true,
  sample = false,
  note,
}: {
  reference: string;
  /** ISO timestamp the server issued the reference at. */
  issuedAt: string;
  /** Animate the seal stamp. Off for static, server-rendered uses. */
  stamped?: boolean;
  /** A paper example, not a record the server issued. */
  sample?: boolean;
  note?: string;
}) {
  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (copiedTimer.current) clearTimeout(copiedTimer.current);
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(reference);
      setCopied(true);
      if (copiedTimer.current) clearTimeout(copiedTimer.current);
      copiedTimer.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const date = new Date(issuedAt).toLocaleDateString("en-ZA", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <div className="card-specular rounded-card border border-line bg-surface-raised p-4">
      <div className="flex items-center gap-3">
        <span className="relative grid size-9 shrink-0 place-items-center rounded-control bg-accent-fill text-on-accent shadow-[0_1px_2px_rgb(23_22_15/0.2)]">
          <motion.span
            initial={stamped ? { scale: 0.55, rotate: -14, opacity: 0 } : false}
            animate={{ scale: 1, rotate: 0, opacity: 1 }}
            transition={{ ...spring.bouncy, delay: 0.06 }}
          >
            <SealCheck weight="fill" aria-hidden className="size-5" />
          </motion.span>
          {stamped && (
            <motion.span
              aria-hidden
              initial={{ scale: 1, opacity: 0.5 }}
              animate={{ scale: 1.9, opacity: 0 }}
              transition={{ duration: 0.9, ease: "easeOut", delay: 0.2 }}
              className="absolute inset-0 rounded-control border border-accent/50"
            />
          )}
        </span>
        <div>
          <p role="status" className="text-callout font-semibold text-ink">
            {sample ? "Quote record preview" : "Quote record saved"}
          </p>
          <p className="text-footnote text-ink-muted">
            {sample ? "Sample date" : "Reference issued"} {date}.
          </p>
        </div>
      </div>

      <div className="mt-3.5 flex items-center justify-between gap-3 rounded-[10px] border border-line bg-canvas-deep/50 px-3.5 py-2.5">
        <div className="min-w-0">
          <p className="font-mono text-micro uppercase text-ink-subtle">
            {sample ? "Sample reference" : "Quote reference"}
          </p>
          <p className="figure mt-0.5 truncate font-mono text-callout tracking-[0.04em] text-ink">
            {reference}
          </p>
        </div>
        <motion.button
          type="button"
          onClick={() => void copy()}
          whileTap={press}
          transition={spring.snappy}
          aria-label={
            copied
              ? sample
                ? "Sample reference copied"
                : "Quote reference copied"
              : sample
                ? "Copy sample reference"
                : "Copy quote reference"
          }
          className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-control border border-line bg-surface px-3 text-footnote font-medium text-ink-muted transition-[border-color,color,background-color] duration-micro ease-ui hover:border-accent/40 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <AnimatePresence mode="wait" initial={false}>
            {copied ? (
              <motion.span
                key="check"
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.6, opacity: 0 }}
                transition={spring.bouncy}
                className="inline-flex items-center gap-1.5 text-verify"
              >
                <Check weight="bold" aria-hidden className="size-3.5" />
                Copied
              </motion.span>
            ) : (
              <motion.span
                key="copy"
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                transition={spring.snappy}
                className="inline-flex items-center gap-1.5"
              >
                <Copy aria-hidden className="size-3.5" />
                Copy
              </motion.span>
            )}
          </AnimatePresence>
        </motion.button>
        <span role="status" className="sr-only">
          {copied ? "Quote reference copied" : ""}
        </span>
      </div>

      <div aria-hidden className="barcode mt-3.5 h-8 w-full opacity-80" data-barcode="" />
      {note && <p className="mt-2.5 text-footnote leading-relaxed text-ink-subtle">{note}</p>}
    </div>
  );
}