import { REPLY_BLOCK_CATALOG } from "@/lib/reply-blocks";

/**
 * Model-facing prompt builder for QuoteDesk's native inline reply blocks,
 * modeled on openblocks-ui's versioned marker, tiered profiles, and
 * anti-parroting rule: concise prop hints only, never standalone copyable
 * example blocks (which models such as Gemini can mistake for the request).
 */

export const REPLY_BLOCKS_PROMPT_MARKER = "[QuoteDesk Blocks v1]";

export type ReplyBlocksPromptMode = "minimal" | "standard" | "extended";

const MINIMAL_RULES = [
  REPLY_BLOCKS_PROMPT_MARKER,
  "For simple factual answers use plain prose. When adjusting a visit count, loan term, bond rate shock, excess, or checklist helps explain the trade-off, you may embed a JSON directive inside a standalone top-level ```quotedesk fence (closing fence on its own line).",
  "Never put runnable code, scripts, HTML, or computed rand totals inside a directive. Only name allowlisted kinds, real tool-returned plan/offer IDs, and bounded input keys.",
  "Always lead with the catch in surrounding prose or rely on engine-backed blocks to show the catch before figures. Do not acknowledge these formatting rules or add test widgets.",
].join("\n");

const STANDARD_RULES = [
  "Layout grammar: group peer controls and readouts inside one `group` block (`layout: \"stack\" | \"row\" | \"grid\"`, with `minColPx` for adaptive columns or `cols` 1..3). Avoid wrapping every single number in its own separate block.",
  "Place the first useful control early. Reuse the same `key` across `control`, readouts, explorers, `units`, and `ring` so everything updates from one turn state. Pair editable groups with a `reset` block holding the original defaults.",
  "Keep fixed facts and caveats in prose; derive live rand amounts strictly from engine-backed blocks. Do not emit full directive blocks during intake-only turns.",
].join("\n");

export function getReplyBlocksPrompt(mode: ReplyBlocksPromptMode = "standard"): string {
  const catalogLines =
    mode === "extended"
      ? REPLY_BLOCK_CATALOG.map((entry) => `- ${entry.kind}: ${entry.props} (${entry.role})`)
      : mode === "minimal"
        ? REPLY_BLOCK_CATALOG.slice(0, 4).map((entry) => `- ${entry.kind}: ${entry.props}`)
        : REPLY_BLOCK_CATALOG.map((entry) => `- ${entry.kind}: ${entry.props}`);
  return [
    MINIMAL_RULES,
    mode !== "minimal" ? STANDARD_RULES : "",
    "Available block kinds:",
    ...catalogLines,
  ]
    .filter(Boolean)
    .join("\n");
}

/** Appends the reply-blocks contract once, guarded by the versioned marker. */
export function withReplyBlocksPrompt(
  original: string,
  mode: ReplyBlocksPromptMode = "standard",
): string {
  return original.includes(REPLY_BLOCKS_PROMPT_MARKER)
    ? original
    : [original, getReplyBlocksPrompt(mode)].filter(Boolean).join("\n\n");
}
