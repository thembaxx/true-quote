"use client";

/**
 * AuditFeed — the rate-table receipt around TurnActivity.
 *
 * Kept as the turn-level adapter so callers that describe the checked tool
 * calls (tool, inputs, verification, blocked ids) keep one stable API while
 * the transcript activity, the step list and the inline details come from the
 * Roam-style TurnActivity model. Warnings still expand on their own.
 */

import { TurnActivity } from "@/components/TurnActivity";
import type { VerificationReport } from "@/lib/verify/grounding";

export interface AuditToolCall {
  tool: string;
  inputs: Record<string, unknown>;
  verified: boolean;
  blockedIds?: string[];
}

export interface AuditFeedProps {
  toolCalls: AuditToolCall[];
  /** The raw message parts, so a running call reads in the present tense. */
  parts?: readonly unknown[];
  pending?: boolean;
  verified: boolean;
  report?: VerificationReport | null;
  defaultExpanded?: boolean;
  className?: string;
}

export function AuditFeed({
  toolCalls,
  parts,
  pending = false,
  verified,
  report,
  defaultExpanded = false,
  className = "",
}: AuditFeedProps) {
  return (
    <TurnActivity
      parts={parts}
      toolCalls={toolCalls}
      pending={pending}
      verified={verified}
      report={report}
      defaultExpanded={defaultExpanded}
      className={className}
    />
  );
}
