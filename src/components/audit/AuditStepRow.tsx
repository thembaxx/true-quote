"use client";

import { Check, WarningCircle } from "@phosphor-icons/react";
import { motion } from "motion/react";
import type { AuditStep } from "@/lib/audit-steps";

const EASE = [0.32, 0.72, 0, 1] as const;

export type AuditRowState = "done" | "active" | "pending" | "failed";

function Marker({ state }: { state: AuditRowState }) {
  if (state === "done") {
    return (
      <motion.span
        initial={{ scale: 0.6 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 520, damping: 28 }}
        className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-verify text-white"
      >
        <Check aria-hidden weight="bold" className="size-2.5" />
      </motion.span>
    );
  }

  if (state === "failed") {
    return (
      <span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-warn text-white">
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
        <motion.span
          animate={{ scale: [1, 1.45, 1], opacity: [0.7, 1, 0.7] }}
          transition={{ repeat: Infinity, duration: 1.4, ease: "easeInOut" }}
          className="size-1.5 rounded-full bg-verify"
        />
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
      transition={{ duration: 0.24, delay: index * 0.05, ease: EASE }}
      className="flex items-start gap-2.5"
    >
      <Marker state={state} />
      <div className="min-w-0 flex-1">
        <p className="text-control font-medium text-ink">{step.label}</p>
        <p className="mt-0.5 font-mono text-caption tabular-nums leading-relaxed text-ink-subtle">
          {step.detail}
        </p>
      </div>
      {step.tag && (
        <span className="mt-0.5 shrink-0 rounded border border-line bg-muted/60 px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-ink-muted">
          {step.tag}
        </span>
      )}
    </motion.li>
  );
}
