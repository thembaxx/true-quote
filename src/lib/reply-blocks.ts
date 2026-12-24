import { z } from "zod";
import { MAX_GP_VISITS } from "@/lib/engine/explore";

/**
 * Native, zero-dependency reply block protocol inspired by openblocks-ui's
 * streaming fence scanner and conservative fallback rules.
 *
 * Unlike arbitrary JSX sandboxes, only allowlisted, Zod-validated directives
 * pointing at QuoteDesk's typed engines are accepted. The model never supplies
 * runnable code or calculated figures.
 */

export const REPLY_BLOCK_LIMITS = {
  blocks: 8,
  characters: 4096,
  maxKeys: 12,
  maxDepth: 4,
} as const;

const FENCE_LANGS = new Set(["quotedesk", "qblock"]);
const STATE_KEY_RE = /^[a-zA-Z][a-zA-Z0-9_-]{0,47}$/;
const BANNED_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export function isSafeTurnKey(key: string): boolean {
  return STATE_KEY_RE.test(key) && !BANNED_KEYS.has(key);
}

const safeKeySchema = z.string().refine(isSafeTurnKey, "Invalid state key");

const gpCompareBlockSchema = z
  .object({
    kind: z.literal("gp-compare"),
    planA: z.string().min(1).max(120),
    planB: z.string().min(1).max(120),
    initialVisits: z.number().int().min(0).max(MAX_GP_VISITS).optional(),
    key: safeKeySchema.optional(),
  })
  .strict();

const gpReadoutBlockSchema = z
  .object({
    kind: z.literal("gp-readout"),
    planA: z.string().min(1).max(120),
    planB: z.string().min(1).max(120),
    key: safeKeySchema.optional(),
    label: z.string().min(1).max(80).optional(),
  })
  .strict();

const quoteCheckBlockSchema = z
  .object({
    kind: z.literal("quote-check"),
    productId: z.string().min(1).max(120),
    category: z.enum(["medical", "insurance", "credit"]),
  })
  .strict();

const controlBlockSchema = z
  .object({
    kind: z.literal("control"),
    key: safeKeySchema,
    label: z.string().min(1).max(64),
    min: z.number().finite().min(0).max(100_000_000),
    max: z.number().finite().min(0).max(100_000_000),
    step: z.number().finite().positive().max(1_000_000).optional(),
    unit: z.string().min(1).max(20).optional(),
    initial: z.number().finite().min(0).max(100_000_000),
    choices: z.array(z.number().finite().min(0).max(100_000_000)).max(6).optional(),
  })
  .strict()
  .refine((data) => data.max >= data.min, "max must be >= min")
  .refine((data) => data.initial >= data.min && data.initial <= data.max, "initial out of bounds");

export const replyBlockSchema = z.discriminatedUnion("kind", [
  gpCompareBlockSchema,
  gpReadoutBlockSchema,
  quoteCheckBlockSchema,
  controlBlockSchema,
]);

export type ReplyBlockSpec = z.infer<typeof replyBlockSchema>;

export type ReplyPart =
  | { kind: "markdown"; text: string }
  | {
      kind: "block";
      id: string;
      code: string;
      pending: boolean;
      error?: "incomplete" | "limit";
    };

export type ReplyBlockPart = Extract<ReplyPart, { kind: "block" }>;

function isPartialOpener(row: string): boolean {
  if (!/^ {0,3}(`{1,}|~{1,})\s*[a-zA-Z]*$/.test(row)) return false;
  const info = row.replace(/^[ `~]+/, "").toLowerCase();
  for (const lang of FENCE_LANGS) {
    if (lang.startsWith(info)) return true;
  }
  return false;
}

/**
 * Splits assistant Markdown into interleaved prose and explicit top-level
 * `quotedesk` / `qblock` directive fences.
 *
 * Longer enclosing fences stay plain code, and while streaming an incomplete
 * trailing fence opener is held back so raw directive markers never flicker.
 */
export function parseReplyBlocks(text: string, streaming = false): ReplyPart[] {
  const result: ReplyPart[] = [];
  let start = 0;
  let offset = 0;
  let count = 0;
  let open: { mark: string; active: boolean; index: number } | undefined;

  const pushProse = (end: number) => {
    const chunk = text.slice(start, end);
    if (chunk.trim()) result.push({ kind: "markdown", text: chunk });
  };

  const pushBlock = (from: number, to: number, pending: boolean) => {
    const code = text.slice(from, to).trimEnd();
    const error =
      ++count > REPLY_BLOCK_LIMITS.blocks || code.length > REPLY_BLOCK_LIMITS.characters
        ? "limit"
        : pending && !streaming
          ? "incomplete"
          : undefined;
    result.push({
      kind: "block",
      id: `b${count - 1}`,
      code: error === "limit" ? "" : code,
      pending: pending && streaming,
      ...(error ? { error } : {}),
    });
  };

  while (offset < text.length) {
    const lf = text.indexOf("\n", offset);
    const end = lf < 0 ? text.length : lf + 1;
    const row = text.slice(offset, lf < 0 ? end : lf).replace(/\r$/, "");
    const match = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(row);

    if (match) {
      const mark = match[1]!;
      const info = match[2]!.trim().toLowerCase();
      if (open) {
        if (!info && mark.startsWith(open.mark)) {
          if (open.active) {
            pushBlock(open.index, offset, false);
            start = end;
          }
          open = undefined;
        }
      } else if (mark[0] !== "`" || !info.includes("`")) {
        const active = FENCE_LANGS.has(info) && (lf >= 0 || !streaming);
        if (active) pushProse(offset);
        open = { active, mark, index: end };
      }
    }

    if (streaming && lf < 0 && !open?.active && (!open || open.index === end) && isPartialOpener(row)) {
      pushProse(offset);
      return result;
    }

    offset = end;
  }

  if (open?.active) pushBlock(open.index, text.length, true);
  else pushProse(text.length);

  return result;
}

/** Returns only prose outside directive fences (safe for speech, copy, summaries). */
export function stripReplyBlocks(text: string, streaming = false): string {
  return parseReplyBlocks(text, streaming)
    .flatMap((part) => (part.kind === "markdown" ? [part.text.trim()] : []))
    .filter(Boolean)
    .join("\n\n");
}

function exceedsDepth(value: unknown, maxDepth: number, depth = 0): boolean {
  if (depth > maxDepth) return true;
  if (value === null || typeof value !== "object") return false;
  if (Array.isArray(value)) {
    return value.some((item) => exceedsDepth(item, maxDepth, depth + 1));
  }
  return Object.values(value).some((item) => exceedsDepth(item, maxDepth, depth + 1));
}

export interface ParsedReplyBlockResult {
  spec: ReplyBlockSpec | null;
  warning: string | null;
  pending: boolean;
}

/**
 * Validates one directive block against the strict allowlist and keeps the
 * previous valid block live if a streamed continuation is incomplete or invalid.
 */
export function resolveReplyBlock(
  part: ReplyBlockPart,
  previousValid: ReplyBlockSpec | null,
): ParsedReplyBlockResult {
  if (part.error === "limit") {
    return {
      spec: previousValid,
      warning: "This interactive block exceeded the size limit.",
      pending: false,
    };
  }
  if (part.error === "incomplete") {
    return {
      spec: previousValid,
      warning: previousValid
        ? "A later update stopped early. Showing the last verified view."
        : "This interactive block stopped before finishing.",
      pending: false,
    };
  }

  const raw = part.code.trim();
  if (!raw) {
    return { spec: previousValid, warning: null, pending: part.pending };
  }

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    if (part.pending) {
      return { spec: previousValid, warning: null, pending: true };
    }
    return {
      spec: previousValid,
      warning: previousValid
        ? "A later update could not be read. Showing the last verified view."
        : "This interactive block could not be read.",
      pending: false,
    };
  }

  if (exceedsDepth(json, REPLY_BLOCK_LIMITS.maxDepth)) {
    return {
      spec: previousValid,
      warning: "This interactive block is nested too deeply.",
      pending: false,
    };
  }

  const parsed = replyBlockSchema.safeParse(json);
  if (!parsed.success) {
    if (part.pending) {
      return { spec: previousValid, warning: null, pending: true };
    }
    return {
      spec: previousValid,
      warning: previousValid
        ? "A later update did not match allowed controls. Showing the last verified view."
        : "This interactive block did not match allowed controls.",
      pending: false,
    };
  }

  return { spec: parsed.data, warning: null, pending: false };
}
