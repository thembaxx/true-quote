"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, SealCheck } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { spring } from "@/lib/motion";

/**
 * The receipt: the same object everywhere True Quote records a decision.
 * A verified seal stamps in, the reference sits in mono with a copy action,
 * and the barcode ties it to the landing proof and the PDF schedule.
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
    <div>
      <div className="flex items-center gap-3">
        <span className="relative grid size-9 shrink-0 place-items-center rounded-full bg-accent-fill text-on-accent">
          <motion.span
            initial={stamped ? { scale: 0.6, rotate: -14, opacity: 0 } : false}
            animate={{ scale: 1, rotate: 0, opacity: 1 }}
            transition={{ ...spring.bouncy, delay: 0.05 }}
          >
            <SealCheck weight="fill" aria-hidden className="size-5" />
          </motion.span>
          {stamped && (
            <motion.span
              aria-hidden
              initial={{ scale: 1, opacity: 0.5 }}
              animate={{ scale: 1.9, opacity: 0 }}
              transition={{ duration: 0.9, ease: "easeOut", delay: 0.2 }}
              className="absolute inset-0 rounded-full border border-accent/50"
            />
          )}
        </span>
        <div>
          <p role="status" className="text-callout font-semibold text-ink">
            {sample ? "Quote record preview" : "Quote record saved"}
          </p>
          <p className="text-callout text-ink-muted">
            {sample ? "Sample date" : "Reference issued"} {date}.
          </p>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-3 rounded-control border border-line bg-canvas-deep/40 px-3 py-2.5">
        <div className="min-w-0">
          <p className="font-mono text-micro uppercase text-ink-subtle">
            {sample ? "Sample reference" : "Quote reference"}
          </p>
          <p className="figure mt-0.5 truncate text-callout tracking-[0.04em] text-ink">
            {reference}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void copy()}
          aria-label={
            copied
              ? sample
                ? "Sample reference copied"
                : "Quote reference copied"
              : sample
                ? "Copy sample reference"
                : "Copy quote reference"
          }
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-footnote text-ink-muted transition-[border-color,color,background-color] duration-micro ease-ui hover:border-accent/40 hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {copied ? (
            <Check weight="bold" aria-hidden className="size-3.5 text-verify" />
          ) : (
            <Copy aria-hidden className="size-3.5" />
          )}
          {copied ? "Copied" : "Copy"}
        </button>
        <span role="status" className="sr-only">
          {copied ? "Quote reference copied" : ""}
        </span>
      </div>

      <div aria-hidden className="barcode mt-3 h-8 w-full opacity-80" data-barcode="" />
      {note && <p className="mt-2 text-callout text-ink-subtle">{note}</p>}
    </div>
  );
}