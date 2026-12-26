"use client";

import { Receipt } from "@phosphor-icons/react/dist/csr/Receipt";
import { SealCheck } from "@phosphor-icons/react/dist/csr/SealCheck";
import { motion, useReducedMotion } from "motion/react";
import { ENTRY_PROOF } from "@/lib/entry-proof";
import { formatZar } from "@/lib/engine/money";
import { duration, spring } from "@/lib/motion";

/**
 * The entry screen's proof receipt: one real published rate-table row, shown
 * catch-first with its price, effective date and source. It is a specimen,
 * not a quote and not a recommendation, and it carries no action of its own.
 */
export function EntryProofReceipt({ className = "" }: { className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.aside
      aria-label="Rate-table specimen"
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={reduce ? { duration: duration.micro } : spring.gentle}
      className={className}
    >
      <div className="overflow-hidden rounded-card border border-line bg-shell">
        <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <span className="inline-flex items-center gap-2 text-caption font-semibold text-ink-muted">
            <Receipt aria-hidden className="size-4.5 shrink-0 text-accent" weight="duotone" />
            Rate-table specimen
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-verify-soft px-2.5 py-1 text-caption font-semibold text-verify">
            <SealCheck aria-hidden className="size-3.5" weight="bold" />
            Checked
          </span>
        </header>

        <div className="flex flex-col gap-4 px-5 py-5">
          <div>
            <p className="text-caption font-medium text-ink-muted">{ENTRY_PROOF.provider}</p>
            <p className="mt-0.5 text-title-3 font-semibold text-ink">{ENTRY_PROOF.plan}</p>
          </div>

          <div className="rounded-row border border-catch/25 bg-catch-soft px-4 py-3">
            <p className="text-caption font-semibold tracking-normal text-catch">The catch</p>
            <p className="mt-1.5 text-pretty text-callout font-medium text-catch">
              {ENTRY_PROOF.catchLead}
            </p>
          </div>

          <div className="border-t border-line pt-4">
            <p className="text-caption text-ink-muted">Principal member rate</p>
            <p className="mt-1 text-figure font-semibold tabular-nums tracking-normal text-ink">
              {formatZar(ENTRY_PROOF.monthlyZar)}
              <span className="ml-1.5 text-footnote font-normal tracking-normal text-ink-muted">
                / month
              </span>
            </p>
          </div>

          <div className="flex flex-col gap-1.5 border-t border-line pt-4 text-caption text-ink-muted">
            <p className="text-pretty">
              <span className="font-medium text-ink">Source:</span> {ENTRY_PROOF.sourceHost} ·
              effective {ENTRY_PROOF.effectiveLabel}
            </p>
            <p className="text-pretty">
              One row from the published rate tables, not a quote. Every comparison card leads with
              its catch and carries its source.
            </p>
          </div>
        </div>
      </div>
    </motion.aside>
  );
}
