"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Check, Copy, SealCheck } from "@phosphor-icons/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { duration, ease, press, spring, staggerDelay } from "@/lib/motion";
import { useFinePointer } from "@/lib/use-fine-pointer";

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
  // Pointer sheen only where a fine pointer exists (plans/016 item 7) and
  // motion is welcome: touch never gets the moving highlight, and a
  // reduced-motion pointer never inherits a highlight chasing the cursor.
  const finePointer = useFinePointer();
  const reduceMotion = useReducedMotion();
  const blur = reduceMotion ? "blur(0px)" : "blur(2px)";

  // rAF-throttled: at most one rect read + style write per frame, however
  // many pointermove events fire between frames.
  const sheenFrame = useRef<number | null>(null);
  const sheenPoint = useRef<{ x: number; y: number } | null>(null);
  const sheenRef = useRef<HTMLSpanElement | null>(null);
  const trackSheen = (event: PointerEvent<HTMLDivElement>) => {
    if (!finePointer || reduceMotion) return;
    sheenPoint.current = { x: event.clientX, y: event.clientY };
    if (sheenFrame.current !== null) return;
    const el = event.currentTarget;
    sheenFrame.current = window.requestAnimationFrame(() => {
      sheenFrame.current = null;
      const pt = sheenPoint.current;
      const sheen = sheenRef.current;
      if (!pt || !sheen) return;
      const rect = el.getBoundingClientRect();
      // Transform on the sheen itself: an inherited CSS variable write on
      // the container would recalc every child per pointer frame.
      sheen.style.transform = `translate3d(${(pt.x - rect.left).toFixed(1)}px, ${(pt.y - rect.top).toFixed(1)}px, 0)`;
    });
  };

  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (copiedTimer.current) clearTimeout(copiedTimer.current);
      if (sheenFrame.current !== null) window.cancelAnimationFrame(sheenFrame.current);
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
    <div
      onPointerMove={trackSheen}
      className="relative overflow-hidden rounded-card border border-line bg-shell p-5 shadow-rest"
    >
      <span aria-hidden className="receipt-grain pointer-events-none absolute inset-0" />
      <div className="relative flex items-center gap-3">
        <span className="relative grid size-9 shrink-0 place-items-center rounded-control bg-accent-fill text-on-accent shadow-[0_1px_2px_rgb(23_22_15/0.2)]">
          <motion.span
            initial={stamped ? { scale: 0.9, rotate: -6, opacity: 0 } : false}
            animate={{ scale: 1, rotate: 0, opacity: 1 }}
            transition={{ ...spring.bouncy, delay: 0.06 }}
          >
            <SealCheck weight="fill" aria-hidden className="size-5" />
          </motion.span>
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
          {/* PopLayout crossfade under the blur mask (the Button pattern):
              mode="wait" serialised the swap through a dead gap, and the
              check rode spring.bouncy, which the house reserves for the
              seal stamp above — a copy check pops on snappy instead. */}
          <AnimatePresence mode="popLayout" initial={false}>
            {copied ? (
              <motion.span
                key="check"
                initial={{ scale: 0.9, opacity: 0, filter: blur }}
                animate={{ scale: 1, opacity: 1, filter: "blur(0px)" }}
                exit={{ scale: 0.9, opacity: 0, filter: blur }}
                transition={spring.snappy}
                className="inline-flex items-center gap-1.5 text-verify"
              >
                <Check weight="bold" aria-hidden className="size-3.5" />
                Copied
              </motion.span>
            ) : (
              <motion.span
                key="copy"
                initial={{ scale: 0.9, opacity: 0, filter: blur }}
                animate={{ scale: 1, opacity: 1, filter: "blur(0px)" }}
                exit={{ scale: 0.9, opacity: 0, filter: blur }}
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
      {finePointer && !reduceMotion && (
        <span aria-hidden ref={sheenRef} className="receipt-sheen" />
      )}
    </div>
  );
}
