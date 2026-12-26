"use client";

import { useEffect, useRef, useState } from "react";
import { Check } from "@phosphor-icons/react/dist/csr/Check";
import { Copy } from "@phosphor-icons/react/dist/csr/Copy";
import { SealCheck } from "@phosphor-icons/react/dist/csr/SealCheck";
import { AnimatePresence, motion } from "motion/react";
import { duration, ease, press, spring, staggerDelay } from "@/lib/motion";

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

  useEffect(
    () => () => {
      if (copiedTimer.current) clearTimeout(copiedTimer.current);
    },
    [],
  );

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

  // Deterministic barcode columns derived from the reference itself
  // (plans/017 item 7): the same reference always draws the same bars.
  const bars = Array.from({ length: 42 }, (_, index) => {
    const code = reference.charCodeAt(index % Math.max(reference.length, 1)) || 48;
    return { key: index, width: 1 + (code % 3) };
  });

  const date = new Date(issuedAt).toLocaleDateString("en-ZA", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <div className="relative overflow-hidden">
      <div className="relative flex items-center gap-3">
        <span className="relative grid size-9 shrink-0 place-items-center rounded-control bg-accent-fill text-on-accent">
          <SealCheck weight="fill" aria-hidden className="size-5" />
        </span>
        <div>
          <p role="status" className="text-callout font-semibold text-ink">
            {sample ? "Quote record preview" : "Quote record saved"}
          </p>
          <p className="text-footnote text-ink-muted">
            {sample ? "Preview date" : "Saved"} {date}.
          </p>
        </div>
      </div>

      <div className="relative mt-3.5 flex items-center justify-between gap-3 border-t border-dashed border-line-strong pt-4">
        <div className="min-w-0">
          <p className="text-caption text-ink-subtle">
            {sample ? "Sample reference" : "Quote reference"}
          </p>
          <p className="figure mt-0.5 break-all font-mono text-callout text-ink">{reference}</p>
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
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-control border border-line-strong bg-shell px-3 text-footnote font-medium text-ink-muted transition-[border-color,color,background-color] duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:border-accent/50 [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <AnimatePresence mode="popLayout" initial={false}>
            {copied ? (
              <motion.span
                key="check"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={spring.snappy}
                className="inline-flex items-center gap-1.5 text-verify"
              >
                <Check weight="bold" aria-hidden className="size-3.5" />
                Copied
              </motion.span>
            ) : (
              <motion.span
                key="copy"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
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

      <div
        aria-hidden
        className="relative mt-3.5 flex h-8 items-stretch justify-between opacity-80"
        data-barcode=""
      >
        {bars.map((bar) => (
          <motion.span
            key={bar.key}
            className="bg-ink"
            style={{ width: `${bar.width}px`, transformOrigin: "bottom" }}
            initial={stamped ? { scaleY: 0 } : false}
            animate={{ scaleY: 1 }}
            transition={{
              duration: duration.short,
              ease: ease.out,
              delay: Math.min(staggerDelay(bar.key), 0.12),
            }}
          />
        ))}
      </div>
      {note && <p className="relative mt-2.5 text-footnote text-ink-subtle">{note}</p>}
    </div>
  );
}
