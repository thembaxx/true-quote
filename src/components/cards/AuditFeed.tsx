"use client";

/**
 * AuditFeed — collapsed/expanded tool-call receipt widget.
 *
 * Pi Roam lesson applied: completed underwriting checks collapse to
 * single-line receipts, expandable on demand. Warnings expand automatically.
 * This separates verified rate-table facts from model commentary so users
 * can audit numbers before clicking through.
 *
 * Renders nothing while streaming — there are no settled tool results yet.
 */

import { useState } from "react";
import {
  CaretDown,
  CheckCircle,
  Clock,
  SealCheck,
  WarningCircle,
  XCircle,
} from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { EASE_EDITORIAL, duration } from "@/lib/motion";
import { useStreaming } from "@/components/streaming-context";
import type { VerificationReport } from "@/lib/verify/grounding";
import { formatZar } from "@/lib/engine/money";

// ── Tool label map ────────────────────────────────────────────────────────────

const TOOL_LABELS: Record<string, string> = {
  searchMedicalPlans: "Medical aid search",
  searchInsuranceQuotes: "Insurance quotes",
  calculateCreditOptions: "Personal loan calc",
  calculateCreditCardOptions: "Credit card payoff",
  searchCreditCards: "Credit card search",
  calculateHomeLoanOptions: "Home loan calc",
  simulateOutOfPocket: "Out-of-pocket sim",
  planMedicalYear: "Annual plan pricing",
  planHousehold: "Household total",
};

// ── Types ─────────────────────────────────────────────────────────────────────

export interface AuditToolCall {
  tool: string;
  inputs: Record<string, unknown>;
  verified: boolean;
  durationMs?: number;
  blockedIds?: string[];
}

export interface AuditFeedProps {
  toolCalls: AuditToolCall[];
  verified: boolean;
  report?: VerificationReport | null;
  defaultExpanded?: boolean;
  className?: string;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function durationLabel(ms?: number): string | null {
  if (!ms || ms <= 0) return null;
  return ms < 1000 ? `${ms}ms` : `${(ms / 1000).toFixed(1)}s`;
}

function formatInputKey(key: string): string {
  return key
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, (s) => s.toUpperCase())
    .replace(/Zar$/, " (ZAR)")
    .replace(/Pct$/, " (%)")
    .trim();
}

function formatInputValue(key: string, value: unknown): string {
  if (Array.isArray(value)) return value.map(String).join(", ");
  if (typeof value === "number") {
    const isZar =
      key.toLowerCase().endsWith("zar") ||
      key.toLowerCase().includes("amount") ||
      key.toLowerCase().includes("premium") ||
      key.toLowerCase().includes("instalment") ||
      key.toLowerCase().includes("fee");
    return isZar && value > 999 ? formatZar(value) : String(value);
  }
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (value === null || value === undefined) return "-";
  return String(value);
}

// ── Sub-components ─────────────────────────────────────────────────────────────

function StatusIcon({ verified, hasWarnings }: { verified: boolean; hasWarnings: boolean }) {
  if (!verified)
    return <XCircle weight="fill" className="size-3.5 shrink-0 text-warn" aria-hidden />;
  if (hasWarnings)
    return <WarningCircle weight="fill" className="size-3.5 shrink-0 text-catch" aria-hidden />;
  return <CheckCircle weight="fill" className="size-3.5 shrink-0 text-verify" aria-hidden />;
}

function ReceiptRow({
  call,
  report,
  defaultExpanded = false,
}: {
  call: AuditToolCall;
  report?: VerificationReport | null;
  defaultExpanded?: boolean;
}) {
  const hasWarnings = Boolean(
    report?.warnings.some((w) => w.severity === "warning") || (call.blockedIds?.length ?? 0) > 0,
  );
  const [expanded, setExpanded] = useState(defaultExpanded || !call.verified || hasWarnings);
  const dur = durationLabel(call.durationMs);
  const label = TOOL_LABELS[call.tool] ?? call.tool;
  const rows = Object.entries(call.inputs).filter(
    ([, v]) => v !== undefined && v !== null && v !== "",
  );

  return (
    <div className="border-t border-line/60 first:border-t-0">
      <button
        type="button"
        onClick={() => setExpanded((p) => !p)}
        aria-expanded={expanded}
        className="flex w-full items-center gap-2 py-2 text-left"
      >
        <StatusIcon verified={call.verified} hasWarnings={hasWarnings} />
        <span className="flex-1 text-micro font-medium text-ink-muted">{label}</span>
        {dur && (
          <span className="flex items-center gap-0.5 text-micro text-ink-faint tabular-nums">
            <Clock weight="regular" className="size-3 shrink-0" aria-hidden />
            {dur}
          </span>
        )}
        <motion.span
          animate={{ rotate: expanded ? 180 : 0 }}
          transition={{ duration: duration.micro, ease: EASE_EDITORIAL }}
          className="text-ink-faint"
        >
          <CaretDown aria-hidden className="size-3" />
        </motion.span>
      </button>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            key="detail"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: duration.micro, ease: EASE_EDITORIAL }}
            className="overflow-hidden"
          >
            <div className="pb-3 pt-0.5">
              {rows.length > 0 && (
                <dl className="mt-1 grid gap-y-1.5">
                  {rows.map(([key, value]) => (
                    <div
                      key={key}
                      className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 text-footnote"
                    >
                      <dt className="text-ink-muted">{formatInputKey(key)}</dt>
                      <dd className="tabular-nums text-ink">{formatInputValue(key, value)}</dd>
                    </div>
                  ))}
                </dl>
              )}

              {(call.blockedIds?.length ?? 0) > 0 && (
                <div className="mt-2.5 flex gap-2 rounded-row border border-warn/20 bg-warn-soft px-3 py-2">
                  <WarningCircle
                    weight="fill"
                    className="mt-0.5 size-4 shrink-0 text-warn"
                    aria-hidden
                  />
                  <p className="text-footnote text-ink">
                    <span className="font-medium">Could not verify:</span>{" "}
                    {call.blockedIds?.join(", ")}
                  </p>
                </div>
              )}

              {report?.warnings.map((w, i) => (
                <div
                  key={i}
                  className="mt-2.5 flex gap-2 rounded-row border border-catch/20 bg-catch-soft px-3 py-2"
                >
                  <WarningCircle
                    weight="fill"
                    className="mt-0.5 size-4 shrink-0 text-catch"
                    aria-hidden
                  />
                  <p className="text-footnote text-ink">{w.message ?? w.code}</p>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Main export ───────────────────────────────────────────────────────────────

export function AuditFeed({
  toolCalls,
  verified,
  report,
  defaultExpanded = false,
  className = "",
}: AuditFeedProps) {
  const streaming = useStreaming();
  if (streaming || toolCalls.length === 0) return null;

  const anyIssue = !verified || Boolean(report?.warnings.length);

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: duration.micro, ease: EASE_EDITORIAL }}
      className={`rounded-card border ${anyIssue ? "border-catch/30 bg-catch-soft/40" : "border-line/60 bg-inset/40"} px-3.5 py-1 ${className}`}
      aria-label="Rate table checks"
    >
      <div className="flex items-center gap-2 py-2">
        {verified && !anyIssue ? (
          <SealCheck weight="fill" className="size-3.5 shrink-0 text-verify" aria-hidden />
        ) : (
          <WarningCircle weight="fill" className="size-3.5 shrink-0 text-catch" aria-hidden />
        )}
        <span className="text-micro font-semibold text-ink-muted">
          {verified && !anyIssue
            ? "All figures matched to rate table"
            : "Figures checked - see warnings below"}
        </span>
      </div>

      <div>
        {toolCalls.map((call, i) => (
          <ReceiptRow
            key={`${call.tool}-${i}`}
            call={call}
            report={i === 0 ? report : undefined}
            defaultExpanded={defaultExpanded}
          />
        ))}
      </div>
    </motion.div>
  );
}
