import "@/lib/zod-jitless";
import { z } from "zod";
import { MAX_GP_VISITS } from "@/lib/engine/explore";

/**
 * Native, zero-dependency reply block protocol inspired by openblocks-ui's
 * streaming fence scanner, prefix-continuity guard, layout grammar, and
 * untrusted state snapshot filtering.
 *
 * Unlike arbitrary JSX sandboxes, only allowlisted, Zod-validated directives
 * pointing at QuoteDesk's typed engines are accepted. The model never supplies
 * runnable code or calculated figures.
 */

export const REPLY_BLOCK_LIMITS = {
  blocks: 8,
  characters: 4096,
  maxKeys: 12,
  maxDepth: 5,
  maxGroupItems: 6,
} as const;

const FENCE_LANGS = new Set(["quotedesk", "qblock"]);
const STATE_KEY_RE = /^[a-zA-Z][a-zA-Z0-9_-]{0,47}$/;
const BANNED_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export function isSafeTurnKey(key: string): boolean {
  return STATE_KEY_RE.test(key) && !BANNED_KEYS.has(key);
}

export type TurnPrimitive = number | boolean | string;

/** Validates and bounds an untrusted state snapshot before seeding or emitting it. */
export function sanitizeTurnChoices(raw: unknown): Record<string, TurnPrimitive> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, TurnPrimitive> = {};
  let count = 0;
  for (const [key, value] of Object.entries(raw)) {
    if (count >= REPLY_BLOCK_LIMITS.maxKeys) break;
    if (!isSafeTurnKey(key)) continue;
    if (typeof value === "number" && Number.isFinite(value)) {
      out[key] = value;
      count++;
    } else if (typeof value === "boolean") {
      out[key] = value;
      count++;
    } else if (typeof value === "string" && value.length <= 200) {
      out[key] = value;
      count++;
    }
  }
  return out;
}

const safeKeySchema = z.string().refine(isSafeTurnKey, "Invalid state key");

const controlOptionSchema = z
  .object({
    label: z.string().min(1).max(40),
    value: z.union([z.number().finite(), z.string().min(1).max(60), z.boolean()]),
  })
  .strict();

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

const loanExplorerBlockSchema = z
  .object({
    kind: z.literal("loan-explorer"),
    offerId: z.string().min(1).max(120),
    principalZar: z.number().finite().positive().max(2_000_000),
    termMonths: z.number().int().min(1).max(120),
    principalKey: safeKeySchema.optional(),
    termKey: safeKeySchema.optional(),
    budgetZar: z.number().finite().positive().max(500_000).optional(),
    budgetKey: safeKeySchema.optional(),
  })
  .strict();

const bondRateShockBlockSchema = z
  .object({
    kind: z.literal("bond-rate-shock"),
    offerId: z.string().min(1).max(120),
    principalZar: z.number().finite().positive().max(20_000_000),
    termMonths: z.number().int().min(12).max(360),
    rateDeltaPct: z.number().finite().min(-2).max(5).optional(),
    principalKey: safeKeySchema.optional(),
    termKey: safeKeySchema.optional(),
    rateDeltaKey: safeKeySchema.optional(),
  })
  .strict();

const excessTradeoffBlockSchema = z
  .object({
    kind: z.literal("excess-tradeoff"),
    planA: z.string().min(1).max(120),
    planB: z.string().min(1).max(120).optional(),
    sumInsuredZar: z.number().finite().positive().max(20_000_000),
    ageYears: z.number().int().min(18).max(90).optional(),
    sumInsuredKey: safeKeySchema.optional(),
    ageKey: safeKeySchema.optional(),
  })
  .strict();

const medicalBreakevenBlockSchema = z
  .object({
    kind: z.literal("medical-breakeven"),
    planA: z.string().min(1).max(120),
    planB: z.string().min(1).max(120),
    adults: z.number().int().min(1).max(6).optional(),
    children: z.number().int().min(0).max(6).optional(),
    gpVisitsPerYear: z.number().int().min(0).max(MAX_GP_VISITS).optional(),
    specialistVisitsPerYear: z.number().int().min(0).max(12).optional(),
    admissionsPerYear: z.number().int().min(0).max(4).optional(),
    gpVisitsKey: safeKeySchema.optional(),
    specialistKey: safeKeySchema.optional(),
    admissionsKey: safeKeySchema.optional(),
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
    controlType: z.enum(["stepper", "switch", "tabs", "select"]).optional(),
    key: safeKeySchema,
    label: z.string().min(1).max(64),
    min: z.number().finite().min(0).max(100_000_000).optional(),
    max: z.number().finite().min(0).max(100_000_000).optional(),
    step: z.number().finite().positive().max(1_000_000).optional(),
    unit: z.string().min(1).max(20).optional(),
    initial: z.union([z.number().finite(), z.boolean(), z.string().min(1).max(60)]),
    choices: z.array(z.number().finite().min(0).max(100_000_000)).max(6).optional(),
    options: z.array(controlOptionSchema).min(2).max(6).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    const kind = data.controlType ?? "stepper";
    if (kind === "stepper") {
      if (typeof data.initial !== "number" || data.min === undefined || data.max === undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "stepper controls require numeric min, max, and initial",
        });
        return;
      }
      if (data.max < data.min) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "max must be >= min" });
      }
      if (data.initial < data.min || data.initial > data.max) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "initial out of bounds" });
      }
    } else if (kind === "switch") {
      if (typeof data.initial !== "boolean") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "switch controls require a boolean initial value",
        });
      }
    } else if (!data.options || data.options.length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `${kind} controls require at least 2 options`,
      });
    }
  });

const unitsBlockSchema = z
  .object({
    kind: z.literal("units"),
    label: z.string().min(1).max(80),
    value: z.number().finite().min(0).max(120),
    valueKey: safeKeySchema.optional(),
    max: z.number().int().min(1).max(120),
    baseline: z.number().int().min(0).max(120).optional(),
    cols: z.number().int().min(1).max(24).optional(),
    unit: z.string().min(1).max(20).optional(),
    note: z.string().min(1).max(140).optional(),
  })
  .strict();

const ringBlockSchema = z
  .object({
    kind: z.literal("ring"),
    label: z.string().min(1).max(80),
    value: z.number().finite().min(0).max(100_000_000),
    valueKey: safeKeySchema.optional(),
    max: z.number().finite().positive().max(100_000_000),
    unit: z.string().min(1).max(20).optional(),
    tone: z.enum(["accent", "catch", "verify"]).optional(),
    note: z.string().min(1).max(140).optional(),
  })
  .strict();

const resetBlockSchema = z
  .object({
    kind: z.literal("reset"),
    label: z.string().min(1).max(40).optional(),
    defaults: z.record(
      safeKeySchema,
      z.union([z.number().finite(), z.boolean(), z.string().max(60)]),
    ),
  })
  .strict()
  .refine(
    (data) => Object.keys(data.defaults).length > 0 && Object.keys(data.defaults).length <= 8,
    {
      message: "reset requires 1 to 8 defaults",
    },
  );

const leafBlockSchema = z.discriminatedUnion("kind", [
  gpCompareBlockSchema,
  gpReadoutBlockSchema,
  loanExplorerBlockSchema,
  bondRateShockBlockSchema,
  excessTradeoffBlockSchema,
  medicalBreakevenBlockSchema,
  quoteCheckBlockSchema,
  controlBlockSchema,
  unitsBlockSchema,
  ringBlockSchema,
  resetBlockSchema,
]);

const groupBlockSchema = z
  .object({
    kind: z.literal("group"),
    layout: z.enum(["stack", "row", "grid"]),
    minColPx: z.number().int().min(100).max(480).optional(),
    cols: z.number().int().min(1).max(3).optional(),
    label: z.string().min(1).max(80).optional(),
    items: z.array(leafBlockSchema).min(1).max(REPLY_BLOCK_LIMITS.maxGroupItems),
  })
  .strict();

export const replyBlockSchema = z.union([leafBlockSchema, groupBlockSchema]);

export type ReplyLeafBlockSpec = z.infer<typeof leafBlockSchema>;
export type ReplyBlockSpec = z.infer<typeof replyBlockSchema>;

/** Single source of truth for prompt instructions generated in reply-block-prompt.ts. */
export const REPLY_BLOCK_CATALOG = [
  {
    kind: "control",
    props:
      "controlType stepper|switch|tabs|select, key, label, initial, min/max/step/unit/choices or options[{label,value}]",
    role: "Turn-scoped input synced with readouts and explorers",
  },
  {
    kind: "gp-compare",
    props: "planA, planB, initialVisits?, key?",
    role: "Engine-backed GP visit explorer with switch-over count",
  },
  {
    kind: "gp-readout",
    props: "planA, planB, key?, label?",
    role: "Live GP cost readout bound to a shared visit control",
  },
  {
    kind: "medical-breakeven",
    props:
      "planA, planB, adults?, children?, gpVisitsPerYear?, specialistVisitsPerYear?, admissionsPerYear?, gpVisitsKey?, specialistKey?, admissionsKey?",
    role: "12-month medical comparison with care counts and catch first",
  },
  {
    kind: "loan-explorer",
    props: "offerId, principalZar, termMonths, principalKey?, termKey?, budgetZar?, budgetKey?",
    role: "Real credit-engine instalment, fees, and budget gap",
  },
  {
    kind: "bond-rate-shock",
    props:
      "offerId, principalZar, termMonths, rateDeltaPct?, principalKey?, termKey?, rateDeltaKey?",
    role: "Real home-loan rate-shock comparison",
  },
  {
    kind: "excess-tradeoff",
    props: "planA, planB?, sumInsuredZar, ageYears?, sumInsuredKey?, ageKey?",
    role: "Indicative insurance premium vs fixed excess ratio",
  },
  {
    kind: "quote-check",
    props: "productId, category (medical|insurance|credit)",
    role: "Interactive pre-choice checklist derived from rate-table gaps",
  },
  {
    kind: "units",
    props: "label, value, valueKey?, max (<=120), baseline?, cols?, unit?, note?",
    role: "Proportional unit grid for waiting periods, visits, or months",
  },
  {
    kind: "ring",
    props: "label, value, valueKey?, max, unit?, tone (accent|catch|verify)?, note?",
    role: "Compact progress ring for budget room or cover ratio",
  },
  {
    kind: "reset",
    props: "label?, defaults (map of key -> primitive)",
    role: "One-tap reset to original turn control values",
  },
  {
    kind: "group",
    props: "layout stack|row|grid, minColPx?, cols (1..3)?, label?, items (1..6 leaf blocks)",
    role: "Flat layout container so peers sit together without a card per figure",
  },
] as const;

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

    if (
      streaming &&
      lf < 0 &&
      !open?.active &&
      (!open || open.index === end) &&
      isPartialOpener(row)
    ) {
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

/**
 * Prefix-continuity check modeled on openblocks-ui's `follows` guard:
 * keep the previous accepted block live only when the newer source extends
 * the same accepted block prefix (or appends/truncates cleanly inside the
 * same opening JSON object). An unrelated invalid replacement fails closed.
 */
export function followsPreviousPrefix(previousCode: string | null, nextCode: string): boolean {
  if (!previousCode) return false;
  const prev = previousCode.trimStart();
  const next = nextCode.trimStart();
  if (!prev || !next) return false;
  if (next.startsWith(prev)) return true;
  // Same accepted opening directive kind/key while tail bytes changed or stopped early.
  const kindMatch = /^\{\s*"kind"\s*:\s*"([a-z-]+)"/.exec(prev);
  const nextKindMatch = /^\{\s*"kind"\s*:\s*"([a-z-]+)"/.exec(next);
  if (kindMatch && nextKindMatch && kindMatch[1] === nextKindMatch[1]) return true;
  // Truncated mid-prefix of the exact previous valid source.
  if (prev.startsWith(next) && next.length >= Math.min(16, prev.length)) return true;
  return false;
}

export interface ParsedReplyBlockResult {
  spec: ReplyBlockSpec | null;
  warning: string | null;
  pending: boolean;
}

/**
 * Validates one directive block against the strict allowlist and keeps the
 * previous valid block live only if a continuation follows the same prefix.
 */
export function resolveReplyBlock(
  part: ReplyBlockPart,
  previousValid: ReplyBlockSpec | null,
  previousCode: string | null = null,
): ParsedReplyBlockResult {
  const canKeepPrevious =
    previousValid !== null &&
    (previousCode === null || followsPreviousPrefix(previousCode, part.code));
  const retained = canKeepPrevious ? previousValid : null;

  if (part.error === "limit") {
    return {
      spec: null,
      warning: "This interactive block exceeded the size limit.",
      pending: false,
    };
  }
  if (part.error === "incomplete") {
    return {
      spec: retained,
      warning: retained
        ? "A later update stopped early. Showing the last verified view."
        : "This interactive block stopped before finishing.",
      pending: false,
    };
  }

  const raw = part.code.trim();
  if (!raw) {
    return { spec: retained, warning: null, pending: part.pending };
  }

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    if (part.pending) {
      return { spec: retained, warning: null, pending: true };
    }
    return {
      spec: retained,
      warning: retained
        ? "A later update could not be read. Showing the last verified view."
        : "This interactive block could not be read.",
      pending: false,
    };
  }

  if (exceedsDepth(json, REPLY_BLOCK_LIMITS.maxDepth)) {
    return {
      spec: null,
      warning: "This interactive block is nested too deeply.",
      pending: false,
    };
  }

  const parsed = replyBlockSchema.safeParse(json);
  if (!parsed.success) {
    if (part.pending) {
      return { spec: retained, warning: null, pending: true };
    }
    return {
      spec: retained,
      warning: retained
        ? "A later update did not match allowed controls. Showing the last verified view."
        : "This interactive block did not match allowed controls.",
      pending: false,
    };
  }

  return { spec: parsed.data, warning: null, pending: false };
}
