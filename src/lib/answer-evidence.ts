/**
 * The normalized read-only evidence behind one finished assistant turn.
 *
 * A turn arrives as message parts, a policy mode and (in the browser) a model
 * spec. This module resolves the spec of record the same way the journal and
 * the page do, checks it, and projects it into the offers, tool inputs,
 * caveats, source status and blocked IDs that every view is allowed to read.
 *
 * It is pure: no network, no storage, no server bundle. Missing metadata stays
 * unknown rather than being guessed, and a presentation fallback here must
 * never revive rejected evidence — a turn that failed its check reports the
 * failure, and the callers route it to the existing blocked path.
 */
import "@/lib/zod-jitless";
import { viewPolicy } from "./view-flags";
import type { Spec } from "@json-render/core";
import { isToolUIPart, type UIMessage } from "ai";
import { resolveRenderedSpec } from "@/lib/deterministic-spec";
import {
  specIsCheckable,
  verifySpec,
  type CheckPart,
  type VerificationReport,
} from "@/lib/verify/grounding";
import { readInlineSummary, type InlineSummary } from "@/lib/inline-result";
import type { ToolCallInputs } from "@/lib/saved-checks";
import { changedSources } from "@/lib/rate-history";

/** The resolved spec of record, sharing one resolution rule across branches. */
export function resolveAnswerSpec(
  modelSpec: Spec | null,
  parts: readonly CheckPart[],
  options: { builderOnly?: boolean } = {},
): Spec | null {
  const strict = options.builderOnly ?? viewPolicy(parts).builderOnly;
  return resolveRenderedSpec(modelSpec, parts, { builderOnly: strict });
}

export interface AnswerEvidence {
  /** The spec of record after shared resolution, or null when nothing verifies. */
  readonly spec: Spec | null;
  readonly checkable: boolean;
  readonly report: VerificationReport | null;
  /** The report is ok and carries at least one traced figure. */
  readonly verified: boolean;
  readonly inline: InlineSummary | null;
  readonly offers: InlineSummary["offers"];
  readonly best: InlineSummary["best"];
  readonly count: number;
  readonly basis: InlineSummary["basis"];
  readonly metrics: InlineSummary["metrics"];
  readonly scenario: InlineSummary["scenario"];
  readonly toolCalls: readonly ToolCallInputs[];
  /** The single tool call when the turn ran exactly one, else undefined. */
  readonly singleCall?: { tool: string; inputs: Record<string, unknown> };
  readonly caveats: readonly string[];
  /** Product IDs (or "*") whose figures failed the check or are blocked. */
  readonly blocked: ReadonlySet<string>;
  /** Rate sources that changed since this turn was recorded; empty while pending. */
  readonly changed: readonly string[];
  readonly pending: boolean;
  readonly halted: boolean;
  readonly builderOnly: boolean;
}

type Parts = UIMessage["parts"];

function readToolCalls(parts: Parts): ToolCallInputs[] {
  const calls: ToolCallInputs[] = [];
  for (const part of parts) {
    if (!isToolUIPart(part) || part.state !== "output-available") continue;
    const output = part.output;
    if (typeof output !== "object" || output === null || Array.isArray(output)) continue;
    const candidate = (output as { inputs?: unknown }).inputs;
    if (typeof candidate === "object" && candidate !== null && !Array.isArray(candidate)) {
      calls.push({
        tool: part.type.slice("tool-".length),
        inputs: candidate as Record<string, unknown>,
      });
    }
  }
  return calls;
}

function readCaveats(spec: Spec | null): string[] {
  if (!spec) return [];
  const elements = (spec.elements ?? {}) as Record<string, { type?: string; props?: unknown }>;
  const out: string[] = [];
  for (const element of Object.values(elements)) {
    if (element?.type !== "CaveatsCard") continue;
    const props = element.props as { items?: unknown } | undefined;
    if (!Array.isArray(props?.items)) continue;
    for (const item of props.items) if (typeof item === "string") out.push(item);
  }
  return out;
}

/**
 * Normalize one finished turn into the evidence every view reads. `pending`
 * (working or streaming) keeps the priced tree closed and blocks everything;
 * `halted` marks a stopped reply; `builderOnly` is the strict server mode the
 * journal enforces. The returned `blocked` set is the single source of truth
 * for what may shortlist, so no view re-derives it.
 */
export function readAnswerEvidence(input: {
  parts: Parts;
  modelSpec: Spec | null;
  builderOnly?: boolean;
  pending?: boolean;
  halted?: boolean;
}): AnswerEvidence {
  const {
    parts,
    modelSpec,
    builderOnly = viewPolicy(input.parts).builderOnly,
    pending = false,
    halted = false,
  } = input;
  const checkParts = parts as readonly CheckPart[];
  const spec = pending || halted ? null : resolveAnswerSpec(modelSpec, checkParts, { builderOnly });
  const checkable = spec ? specIsCheckable(spec) : false;
  // A half-streamed spec reads as missing figures, so only a finished turn is
  // checked; the check runs on any resolved spec, and the inline projection
  // stays gated on checkability exactly as the reply has always done it.
  const report = spec && !pending ? verifySpec(spec, checkParts) : null;
  const changed = pending ? [] : changedSources(parts);
  const inline = spec && checkable ? readInlineSummary(spec) : null;

  const blocked = new Set<string>();
  if (halted || changed.length > 0) blocked.add("*");
  if (pending) blocked.add("*");
  if (report && !report.ok) blocked.add("*");
  for (const error of report?.errors ?? []) {
    if (error.productId) blocked.add(error.productId);
  }

  const toolCalls = pending || halted ? [] : readToolCalls(parts);
  const singleCall =
    toolCalls.length === 1 ? { tool: toolCalls[0].tool, inputs: toolCalls[0].inputs } : undefined;

  return {
    spec,
    checkable,
    report,
    verified: Boolean(report?.ok && report.figures > 0),
    inline,
    offers: inline?.offers ?? [],
    best: inline?.best ?? null,
    count: inline?.count ?? 0,
    basis: inline?.basis ?? "price",
    metrics: inline?.metrics ?? [],
    scenario: inline?.scenario ?? null,
    toolCalls,
    ...(singleCall ? { singleCall } : {}),
    caveats: readCaveats(spec),
    blocked,
    changed,
    pending,
    halted,
    builderOnly,
  };
}
