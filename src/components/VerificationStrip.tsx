"use client";

import { useState } from "react";
import { ArrowClockwise, CaretRight, SealCheck, WarningCircle } from "@phosphor-icons/react";
import { Sheet } from "@/components/ui/Sheet";
import { Pill } from "@/components/ui/Pill";
import type { VerificationReport } from "@/lib/verify/grounding";
import { keepMoneyTogether } from "@/lib/keep-money";

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/**
 * The receipt on a finished turn: a compact, tappable line. The sheet holds the
 * detail; an unverified turn states the gap in the open instead of hiding it.
 */
export function VerificationPill({
  report,
  onRetry,
  retrying = false,
}: {
  report: VerificationReport;
  onRetry?: () => void;
  retrying?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const { ok, figures, traced, calls, errors, warnings } = report;
  const findings = [...errors, ...warnings].filter(
    (finding, index, all) =>
      all.findIndex((item) => item.code === finding.code && item.message === finding.message) === index,
  );

  if (figures === 0 && findings.length === 0) return null;

  if (!ok) {
    return (
      <div role="alert" className="flex flex-col gap-2 border-l-2 border-warn py-1 pl-4">
        <p className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-warn">
          <WarningCircle aria-hidden className="size-4" weight="fill" />
          Unverified · do not lock
        </p>
        <p className="text-callout leading-relaxed text-ink">
          {plural(errors.length, "figure")} did not match the rate tables. Quotes on this turn cannot be locked.
        </p>
        {findings.length > 0 && (
          <ul className="flex list-disc flex-col gap-0.5 pl-5 text-caption text-ink-muted">
            {findings.slice(0, 3).map((finding) => (
              <li key={`${finding.code}-${finding.message}`}>{keepMoneyTogether(finding.message)}</li>
            ))}
          </ul>
        )}
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            disabled={retrying}
            aria-busy={retrying}
            className="mt-0.5 inline-flex min-h-11 w-fit items-center gap-2 rounded-control border border-warn/40 bg-surface px-4 text-footnote font-semibold text-ink transition-colors duration-short hover:border-warn/70 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <ArrowClockwise aria-hidden className="size-4" weight="bold" />
            {retrying ? "Comparing again" : "Compare again"}
          </button>
        )}
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group inline-flex min-h-11 w-fit items-center gap-2 border-t border-line pt-3 text-caption text-ink-muted transition-colors duration-short hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <SealCheck aria-hidden className="size-4 shrink-0 text-verify" weight="fill" />
        <span className="text-left">
          <span className="text-ink">Checked {plural(traced, "figure")}</span>
          <span> · {plural(calls, "table")}</span>
          <span className="mt-0.5 block font-mono text-[10px] uppercase tracking-[0.08em] text-ink-subtle transition-colors group-hover:text-ink">
            What was checked
          </span>
        </span>
        {warnings.length > 0 && <Pill tone="catch">{warnings.length} note</Pill>}
        <CaretRight aria-hidden className="size-3.5 text-ink-subtle" />
      </button>

      <Sheet open={open} onClose={() => setOpen(false)} title="What was checked">
        <div className="flex flex-col gap-4 pb-2">
          <div className="flex items-center gap-2.5 rounded-input border border-verify/30 bg-verify-soft/60 px-3.5 py-3">
            <SealCheck aria-hidden className="size-5 shrink-0 text-verify" weight="fill" />
            <div>
              <p className="text-callout font-semibold text-ink">Every figure traces to a rate table.</p>
              <p className="text-caption text-ink-muted">
                {plural(traced, "figure")} re-derived from {plural(calls, "tool result")}.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <p className="font-mono text-micro uppercase text-ink-subtle">How it is checked</p>
            <p className="text-body leading-relaxed text-ink-muted">
              The cards are built only from the tool results in this turn. Before a quote can be locked, the
              same figures are re-derived on the server; a number that cannot be traced is refused there too.
            </p>
          </div>

          {findings.length > 0 && (
            <div className="flex flex-col gap-2 border-t border-line pt-3">
              <p className="font-mono text-micro uppercase text-ink-subtle">Notes</p>
              <ul className="flex list-disc flex-col gap-1 pl-5 text-footnote text-ink-muted">
                {findings.map((finding) => (
                  <li key={`${finding.code}-${finding.message}`}>{keepMoneyTogether(finding.message)}</li>
                ))}
              </ul>
            </div>
          )}

          <p className="text-caption text-ink-subtle">
            Indicative 2025 rate tables. A locked quote still needs underwriting, and credit needs an NCA
            affordability assessment.
          </p>
        </div>
      </Sheet>
    </>
  );
}
