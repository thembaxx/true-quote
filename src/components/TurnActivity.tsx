"use client";

/**
 * TurnActivity — the transcript wheel for the rate-table work in one turn.
 *
 * Pi Roam lesson applied: tool calls read as activity, not as a debug log.
 * While a turn runs, one 44px row faces the newest call in the present tense
 * ("Pricing a full year of care"). When the run settles it rolls to a summary
 * phrase built from the tools' own words ("Checked medical aid rates and
 * priced a full year of care"). Tapping the row opens the step list: one row
 * per call with what it was about and whether it finished, failed or is
 * still running. A step expands inline to its Input and Output. Warnings open
 * the panel on their own so the catch is never folded away.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { Calculator } from "@phosphor-icons/react/dist/csr/Calculator";
import { CaretDown } from "@phosphor-icons/react/dist/csr/CaretDown";
import { ChartBarHorizontal } from "@phosphor-icons/react/dist/csr/ChartBarHorizontal";
import { Check } from "@phosphor-icons/react/dist/csr/Check";
import { CircleNotch } from "@phosphor-icons/react/dist/csr/CircleNotch";
import { MagnifyingGlass } from "@phosphor-icons/react/dist/csr/MagnifyingGlass";
import { SealCheck } from "@phosphor-icons/react/dist/csr/SealCheck";
import { Sigma } from "@phosphor-icons/react/dist/csr/Sigma";
import { WarningCircle } from "@phosphor-icons/react/dist/csr/WarningCircle";
import { XCircle } from "@phosphor-icons/react/dist/csr/XCircle";
import { AnimatePresence, motion } from "motion/react";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { EASE_EDITORIAL, duration } from "@/lib/motion";
import { readTurnActivity, type TurnStep } from "@/lib/turn-activity";
import type { VerificationReport } from "@/lib/verify/grounding";

interface ActivityToolCall {
  tool: string;
  inputs: Record<string, unknown>;
  verified: boolean;
  blockedIds?: string[];
}

export interface TurnActivityProps {
  /** The turn's message parts, read live so running calls show in the present tense. */
  parts?: readonly unknown[];
  toolCalls?: readonly ActivityToolCall[];
  pending?: boolean;
  verified?: boolean;
  report?: VerificationReport | null;
  defaultExpanded?: boolean;
  className?: string;
}

const KIND_ICON = {
  search: MagnifyingGlass,
  calculate: Calculator,
  simulate: ChartBarHorizontal,
  total: Sigma,
} as const;

function isToolPart(part: unknown): boolean {
  if (typeof part !== "object" || part === null) return false;
  const type = (part as { type?: unknown }).type;
  return typeof type === "string" && (type === "dynamic-tool" || type.startsWith("tool-"));
}

function WheelMark({ className = "" }: { className?: string }) {
  const reduce = useAppReducedMotion();
  if (reduce) {
    return <CircleNotch aria-hidden weight="bold" className={`size-4 shrink-0 ${className}`} />;
  }
  return (
    <motion.span
      aria-hidden
      animate={{ rotate: 360 }}
      transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
      className={`inline-flex shrink-0 ${className}`}
    >
      <CircleNotch weight="bold" className="size-4" />
    </motion.span>
  );
}

function stepStatusWord(step: TurnStep): string {
  if (step.status === "running") return "Running";
  if (step.status === "failed") return step.failure ?? "Failed";
  return "Done";
}

function StepRow({ step, pending }: { step: TurnStep; pending: boolean }) {
  const [open, setOpen] = useState(false);
  const reduce = useAppReducedMotion();
  const motionTime = reduce ? 0 : duration.micro;
  const running = pending && step.status === "running";
  const KindIcon = KIND_ICON[step.kind];

  return (
    <div
      className="border-t border-line/60 first:border-t-0"
      data-turn-step=""
      data-step-state={step.status}
    >
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex min-h-11 w-full items-start gap-2.5 py-2.5 text-left outline-none focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
      >
        <KindIcon className="mt-0.5 size-4 shrink-0 text-ink-subtle" />
        <span className="min-w-0 flex-1">
          <span className="block text-callout font-medium text-ink">
            {running ? step.runningLabel : step.pastLabel}
          </span>
          {step.argument && (
            <span className="mt-0.5 block text-pretty text-footnote text-ink-muted">
              {step.argument}
            </span>
          )}
        </span>
        <span
          className={`mt-0.5 inline-flex shrink-0 items-center gap-1.5 text-caption tabular-nums ${
            step.status === "failed" ? "font-medium text-catch" : "text-ink-muted"
          }`}
        >
          {running ? (
            <WheelMark />
          ) : step.status === "failed" ? (
            <XCircle aria-hidden weight="fill" className="size-3.5 text-catch" />
          ) : (
            <Check aria-hidden weight="bold" className="size-3.5 text-verify" />
          )}
          {stepStatusWord(step)}
        </span>
        <motion.span
          aria-hidden
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: motionTime, ease: EASE_EDITORIAL }}
          className="mt-0.5 shrink-0 text-ink-faint"
        >
          <CaretDown className="size-3.5" />
        </motion.span>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="detail"
            initial={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, height: "auto" }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={{ duration: motionTime, ease: EASE_EDITORIAL }}
            className="overflow-hidden"
          >
            <div className="mb-2 grid gap-3 rounded-input border border-line/70 bg-shell/70 p-3 @min-[30rem]:grid-cols-2">
              <div className="min-w-0">
                <p className="text-caption font-medium text-ink-subtle">Input</p>
                {step.inputRows.length > 0 ? (
                  <dl className="mt-1.5 grid gap-y-1.5">
                    {step.inputRows.map((row) => (
                      <div
                        key={row.label}
                        className="grid grid-cols-[minmax(0,1fr)_minmax(0,auto)] gap-x-3 text-footnote"
                      >
                        <dt className="break-words text-ink-muted">{row.label}</dt>
                        <dd className="text-right tabular-nums text-ink">{row.value}</dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <p className="mt-1.5 text-footnote text-ink-muted">No inputs recorded.</p>
                )}
              </div>
              <div className="min-w-0">
                <p className="text-caption font-medium text-ink-subtle">Output</p>
                <p className="mt-1.5 whitespace-pre-wrap break-words text-footnote text-ink">
                  {step.status === "running"
                    ? "Still running. The result lands here when the check settles."
                    : step.status === "failed"
                      ? step.failure
                        ? `Stopped: ${step.failure}.`
                        : "The check failed."
                      : (step.outputText ?? "No output recorded.")}
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function TurnActivity({
  parts,
  toolCalls = [],
  pending = false,
  verified = true,
  report,
  defaultExpanded = false,
  className = "",
}: TurnActivityProps) {
  const reduce = useAppReducedMotion();
  const motionTime = reduce ? 0 : duration.micro;
  const sourceParts = useMemo(() => {
    if (parts && parts.some(isToolPart)) return parts;
    if (toolCalls.length > 0) {
      return toolCalls.map((call, index) => ({
        type: `tool-${call.tool}`,
        toolCallId: `${call.tool}-${index}`,
        state: "output-available",
        input: call.inputs,
      }));
    }
    return parts ?? [];
  }, [parts, toolCalls]);
  const model = useMemo(() => readTurnActivity(sourceParts, { pending }), [sourceParts, pending]);

  const warnings = report?.warnings ?? [];
  const blockedIds = useMemo(
    () => [...new Set(toolCalls.flatMap((call) => call.blockedIds ?? []))],
    [toolCalls],
  );
  const unverified = !pending && toolCalls.some((call) => !call.verified);
  const verificationIssue =
    !pending && (!verified || warnings.length > 0 || blockedIds.length > 0 || unverified);
  // While the turn runs, a false `verified` only means "not settled yet";
  // it must not paint the row as a warning or open the panel early.
  const anyIssue = verificationIssue || model.failedCount > 0;

  const [expanded, setExpanded] = useState(defaultExpanded || (!pending && anyIssue));
  const previousIssue = useRef(anyIssue);
  useEffect(() => {
    if (anyIssue && !previousIssue.current) setExpanded(true);
    previousIssue.current = anyIssue;
  }, [anyIssue]);

  if (model.steps.length === 0) return null;
  if (!pending && !verified) return null;

  const activeLabel = pending
    ? (model.running?.runningLabel ?? model.summary ?? "Checking the rate tables")
    : model.summary || "Figures checked - see warnings below";
  const warningNote =
    warnings.length > 0
      ? `${warnings.length} ${warnings.length === 1 ? "warning" : "warnings"}`
      : blockedIds.length > 0
        ? "Could not verify"
        : "";

  return (
    <motion.div
      data-turn-activity=""
      data-activity-state={
        pending ? (model.active ? "working" : "checking") : anyIssue ? "warning" : "settled"
      }
      initial={{ opacity: 0, y: reduce ? 0 : 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: motionTime, ease: EASE_EDITORIAL }}
      className={`@container w-full max-w-[34rem] rounded-card border ${
        anyIssue ? "border-catch/30 bg-catch-soft/40" : "border-line/70 bg-inset/40"
      } ${className}`}
      aria-label="Rate table checks"
    >
      <button
        type="button"
        onClick={() => setExpanded((value) => !value)}
        aria-expanded={expanded}
        className="flex min-h-11 w-full items-center gap-2.5 rounded-card px-3 text-left outline-none transition-colors duration-micro ease-ui focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent [@media(hover:hover)_and_(pointer:fine)]:hover:bg-shell/60"
      >
        {model.failedCount > 0 ? (
          <WarningCircle aria-hidden weight="fill" className="size-4 shrink-0 text-catch" />
        ) : pending && model.active ? (
          <WheelMark className="text-ink-muted" />
        ) : pending ? (
          <Check aria-hidden weight="bold" className="size-4 shrink-0 text-ink-subtle" />
        ) : anyIssue ? (
          <WarningCircle aria-hidden weight="fill" className="size-4 shrink-0 text-catch" />
        ) : (
          <SealCheck aria-hidden weight="fill" className="size-4 shrink-0 text-verify" />
        )}
        <span
          className="min-w-0 flex-1 text-pretty text-callout font-medium text-ink-muted"
          {...(pending && model.active
            ? { role: "status", "aria-live": "polite", "aria-atomic": "true" }
            : {})}
        >
          {activeLabel}
        </span>
        {warningNote ? (
          <span className="shrink-0 text-caption font-medium tabular-nums text-catch">
            {warningNote}
          </span>
        ) : (
          <span className="shrink-0 text-caption tabular-nums text-ink-subtle">
            {model.steps.length} {model.steps.length === 1 ? "check" : "checks"}
          </span>
        )}
        <motion.span
          aria-hidden
          animate={{ rotate: expanded ? 180 : 0 }}
          transition={{ duration: motionTime, ease: EASE_EDITORIAL }}
          className="shrink-0 text-ink-faint"
        >
          <CaretDown className="size-3.5" />
        </motion.span>
      </button>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            key="steps"
            initial={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, height: "auto" }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={{ duration: motionTime, ease: EASE_EDITORIAL }}
            className="overflow-hidden"
          >
            <div className="border-t border-line/60 px-3 pb-2">
              {verificationIssue && (
                <p className="pt-2 text-caption font-medium text-ink-muted">
                  Figures checked - see warnings below
                </p>
              )}
              {warnings.map((warning, index) => (
                <div
                  key={`${warning.code ?? "warning"}-${index}`}
                  className="mt-2 flex gap-2 rounded-row border border-catch/20 bg-catch-soft px-3 py-2"
                >
                  <WarningCircle
                    weight="fill"
                    className="mt-0.5 size-4 shrink-0 text-catch"
                    aria-hidden
                  />
                  <p className="text-footnote text-ink">{warning.message ?? warning.code}</p>
                </div>
              ))}
              {blockedIds.length > 0 && (
                <div className="mt-2 flex gap-2 rounded-row border border-warn/20 bg-warn-soft px-3 py-2">
                  <WarningCircle
                    weight="fill"
                    className="mt-0.5 size-4 shrink-0 text-warn"
                    aria-hidden
                  />
                  <p className="text-footnote text-ink">
                    <span className="font-medium">Could not verify:</span> {blockedIds.join(", ")}
                  </p>
                </div>
              )}
              {model.steps.map((step) => (
                <StepRow key={step.id} step={step} pending={pending} />
              ))}
              {!anyIssue && verified && (
                <p className="flex items-center gap-1.5 border-t border-line/60 py-2 text-caption text-ink-muted">
                  <SealCheck aria-hidden weight="fill" className="size-3.5 shrink-0 text-verify" />
                  All figures matched to rate table
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
