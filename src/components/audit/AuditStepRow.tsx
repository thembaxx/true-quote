"use client";

import { Check, WarningCircle } from "@phosphor-icons/react";
import { motion, useReducedMotion } from "motion/react";
import type { AuditStep } from "@/lib/audit-steps";
import { duration, ease, spring, staggerDelay } from "@/lib/motion";

export type AuditRowState = "done" | "active" | "pending" | "failed";

function Marker({ state }: { state: AuditRowState }) {
  const reduceMotion = useReducedMotion();
  if (state === "done") {
    return (
      <motion.span
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={spring.snappy}
        className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-verify text-on-verify"
      >
        <Check aria-hidden weight="bold" className="size-2.5" />
      </motion.span>
    );
  }

  if (state === "failed") {
    return (
      <span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-warn text-on-warn">
        <WarningCircle aria-hidden weight="bold" className="size-2.5" />
      </span>
    );
  }

  return (
    <span
      aria-hidden
      className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border border-line-strong"
    >
      {state === "active" ? (
        reduceMotion ? (
          <span className="size-1.5 rounded-full bg-verify opacity-70" />
        ) : (
          <motion.span
            animate={{ scale: [1, 1.45, 1], opacity: [0.7, 1, 0.7] }}
            transition={{ repeat: Infinity, duration: 1.4, ease: ease.inOut }}
            className="size-1.5 rounded-full bg-verify"
          />
        )
      ) : (
        <span className="size-1 rounded-full bg-line-strong" />
      )}
    </span>
  );
}

/** One line of the rate-table check, from waiting to checked. */
export function AuditStepRow({
  step,
  state,
  index,
}: {
  step: AuditStep;
  state: AuditRowState;
  index: number;
}) {
  const pending = state === "pending";

  return (
    <motion.li
      initial={{ opacity: 0, x: -4 }}
      animate={{ opacity: pending ? 0.55 : 1, x: 0 }}
      transition={{ duration: duration.short, ease: ease.out, delay: staggerDelay(index) }}
      className="flex items-start gap-2.5"
    >
      <Marker state={state} />
      <div className="min-w-0 flex-1">
        <p className="text-footnote font-medium text-ink">{step.label}</p>
        <p className="mt-0.5 text-footnote tabular-nums text-ink-muted">{step.detail}</p>
      </div>
      {step.tag && (
        <span className="mt-0.5 shrink-0 rounded-md border border-line bg-inset px-2 py-0.5 font-mono text-caption font-medium text-ink-muted">
          {step.tag}
        </span>
      )}
    </motion.li>
  );
}
