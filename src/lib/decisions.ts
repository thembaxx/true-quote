import { appendFile, mkdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { searchCredit } from "@/lib/engine/credit";
import { searchInsurance } from "@/lib/engine/insurance";
import { searchMedical } from "@/lib/engine/medical";
import { recordEvent } from "@/lib/event-store";
import { creditSearchSchema, insuranceSearchSchema, medicalSearchSchema } from "@/lib/inputs";
import { waitForTurn, type TurnRecord } from "@/lib/runs";
import type { RateRow } from "@/lib/verify/grounding";

/** Local, append-only decision log. A demo has no warehouse, and a JSONL file is honest. */
const DATA = process.env.DATA_DIR ?? join(process.cwd(), ".data");
const DECISIONS_FILE = join(DATA, "decisions.jsonl");

/** A proposed quote must be confirmed inside this window, or the figures are stale. */
export const DECISION_WINDOW_MS = 10 * 60_000;

export const quoteSchema = z.object({
  productId: z.string().min(1).max(80),
  category: z.enum(["medical", "insurance", "credit"]),
  provider: z.string().min(1).max(60),
  name: z.string().min(1).max(120),
  monthlyZar: z.number().min(0),
});

export type Quote = z.infer<typeof quoteSchema>;
export type QuoteCategory = Quote["category"];

/** The inputs a live panel is showing, so the server can re-derive its rows. */
export const liveInputSchema = z.discriminatedUnion("category", [
  z.object({ category: z.literal("medical"), inputs: medicalSearchSchema }),
  z.object({ category: z.literal("insurance"), inputs: insuranceSearchSchema }),
  z.object({ category: z.literal("credit"), inputs: creditSearchSchema }),
]);

export type LiveInput = z.infer<typeof liveInputSchema>;

interface PendingRecord {
  type: "pending";
  id: string;
  chatId: string;
  at: number;
  turnId: string | null;
  /** When the evidence turn closed, so the decision can be timed from it. */
  turnAt: number | null;
  turnOk: boolean | null;
  evidence: "turn" | "live";
  quote: Quote;
}

interface BoundRecord {
  type: "bound";
  id: string;
  at: number;
  consent: true;
  reference: string;
}

type DecisionRecord = PendingRecord | BoundRecord;

export type BlockCode =
  | "unknown_turn"
  | "unverified_turn"
  | "unknown_product"
  | "price_mismatch"
  | "provider_mismatch"
  | "name_mismatch"
  | "unknown_decision"
  | "expired_decision"
  | "consent_required";

export interface Blocked {
  status: "blocked";
  code: BlockCode;
  message: string;
}

export interface EvidenceSummary {
  turnId: string | null;
  ok: boolean | null;
  figures: number | null;
  traced: number | null;
  calls: number | null;
}

export interface Proposed {
  status: "proposed";
  decisionId: string;
  at: number;
  /** The quote as the rate table holds it, which is what the client should show. */
  quote: Quote;
  evidence: EvidenceSummary;
}

export interface Bound {
  status: "bound";
  reference: string;
  at: number;
  decisionMs: number | null;
}

export type ProposeResult = Proposed | Blocked;
export type ConfirmResult = Bound | Blocked;

const cents = (amount: number): number => Math.round(amount * 100);

const normalise = (text: string): string => text.trim().replace(/\s+/g, " ").toLowerCase();

const rand = (amount: number): string => `R${amount.toLocaleString("en-ZA")}`;

async function appendDecision(record: DecisionRecord): Promise<void> {
  await mkdir(DATA, { recursive: true });
  await appendFile(DECISIONS_FILE, `${JSON.stringify(record)}\n`, "utf8");
}

export async function readDecisions(): Promise<DecisionRecord[]> {
  try {
    const raw = await readFile(DECISIONS_FILE, "utf8");
    return raw
      .split("\n")
      .flatMap((line) => {
        if (!line.trim()) return [];
        try {
          return [JSON.parse(line) as DecisionRecord];
        } catch {
          return [];
        }
      });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

/** Rows the live panel is showing right now, recomputed on the server from the same tables. */
function liveRows(live: LiveInput): RateRow[] {
  if (live.category === "medical") {
    return searchMedical(live.inputs).options.map((option) => ({
      productId: option.planId,
      provider: option.scheme,
      name: option.plan,
      monthlyZar: option.monthlyPremiumZar,
      finePrintCatch: option.finePrintCatch,
    }));
  }
  if (live.category === "insurance") {
    return searchInsurance(live.inputs).quotes.map((quote) => ({
      productId: quote.planId,
      provider: quote.provider,
      name: quote.plan,
      monthlyZar: quote.monthlyPremiumZar,
      finePrintCatch: quote.finePrintCatch,
    }));
  }
  return searchCredit(live.inputs).options.map((option) => ({
    productId: option.offerId,
    provider: option.lender,
    name: option.product,
    monthlyZar: option.monthlyTotalZar,
    finePrintCatch: option.finePrintCatch,
  }));
}

function referenceFor(): string {
  const random = crypto.randomUUID().replace(/-/g, "").slice(0, 6).toUpperCase();
  return `CC-${new Date().getFullYear()}-${random}`;
}

async function blocked(
  code: BlockCode,
  message: string,
  context: { at: number; turnId?: string | null; turnOk?: boolean | null; quote?: Quote; turnAt?: number | null },
): Promise<Blocked> {
  await recordEvent({
    id: `blocked:${crypto.randomUUID()}`,
    name: "lock_blocked",
    at: context.at,
    code,
    turnId: context.turnId ?? undefined,
    turnOk: context.turnOk ?? undefined,
    productId: context.quote?.productId,
    category: context.quote?.category,
    monthlyZar: context.quote?.monthlyZar,
    decisionMs: context.turnAt ? context.at - context.turnAt : undefined,
  });
  return { status: "blocked", code, message };
}

/**
 * Checks a quote against the evidence for the turn that showed it, then records the
 * decision. The browser cannot lock a figure the server did not see.
 */
export async function proposeDecision(request: {
  chatId: string;
  turnId?: string;
  quote: Quote;
  live?: LiveInput;
}): Promise<ProposeResult> {
  const at = Date.now();
  const { quote } = request;
  const turn: TurnRecord | null = request.turnId ? await waitForTurn(request.turnId) : null;

  if (request.turnId && !turn) {
    return blocked(
      "unknown_turn",
      "That answer is not on the server record, so its figures cannot be locked. Ask for the comparison again.",
      { at, turnId: request.turnId, quote },
    );
  }
  if (turn && !turn.ok) {
    const reason = turn.aborted
      ? "That reply was cut off before it finished"
      : "The rate table did not back every figure in that answer";
    return blocked(
      "unverified_turn",
      `${reason}, so nothing in it can be locked. Ask again and check what follows.`,
      { at, turnId: turn.turnId, turnOk: turn.ok, turnAt: turn.at, quote },
    );
  }

  const rows = request.live ? liveRows(request.live) : turn?.rows ?? [];
  const row = rows.find((candidate) => candidate.productId === quote.productId);
  if (!row) {
    return blocked(
      "unknown_product",
      "That product was never priced in this comparison, so there is no rate-table row to lock.",
      { at, turnId: turn?.turnId, turnOk: turn?.ok, turnAt: turn?.at, quote },
    );
  }
  if (cents(row.monthlyZar) !== cents(quote.monthlyZar)) {
    return blocked(
      "price_mismatch",
      `The rate table prices ${row.provider} ${row.name} at ${rand(row.monthlyZar)} a month, not ${rand(quote.monthlyZar)}. Locking this card would post a figure that does not exist.`,
      { at, turnId: turn?.turnId, turnOk: turn?.ok, turnAt: turn?.at, quote },
    );
  }
  if (normalise(row.provider) !== normalise(quote.provider)) {
    return blocked(
      "provider_mismatch",
      `The rate table lists this product under ${row.provider}, not ${quote.provider}.`,
      { at, turnId: turn?.turnId, turnOk: turn?.ok, turnAt: turn?.at, quote },
    );
  }
  if (normalise(row.name) !== normalise(quote.name)) {
    return blocked(
      "name_mismatch",
      `The rate table calls this product ${row.name}, not ${quote.name}.`,
      { at, turnId: turn?.turnId, turnOk: turn?.ok, turnAt: turn?.at, quote },
    );
  }

  const canonical: Quote = {
    productId: row.productId,
    category: quote.category,
    provider: row.provider,
    name: row.name,
    monthlyZar: row.monthlyZar,
  };
  const pending: PendingRecord = {
    type: "pending",
    id: crypto.randomUUID(),
    chatId: request.chatId,
    at,
    turnId: turn?.turnId ?? null,
    turnAt: turn?.at ?? null,
    turnOk: turn?.ok ?? null,
    evidence: request.live ? "live" : "turn",
    quote: canonical,
  };
  await appendDecision(pending);

  await recordEvent({
    id: `lock:${pending.id}`,
    name: "lock_quote",
    at,
    turnId: pending.turnId ?? undefined,
    turnOk: pending.turnOk ?? undefined,
    figures: turn?.figures,
    traced: turn?.traced,
    calls: turn?.calls,
    errorCount: turn?.errorCount,
    productId: canonical.productId,
    category: canonical.category,
    monthlyZar: canonical.monthlyZar,
    decisionMs: pending.turnAt ? at - pending.turnAt : undefined,
  });

  return {
    status: "proposed",
    decisionId: pending.id,
    at,
    quote: canonical,
    evidence: {
      turnId: pending.turnId,
      ok: pending.turnOk,
      figures: turn?.figures ?? null,
      traced: turn?.traced ?? null,
      calls: turn?.calls ?? null,
    },
  };
}

/** Records the human decision. The reference is issued here, never by the browser. */
export async function confirmDecision(input: {
  decisionId: string;
  consent: boolean;
}): Promise<ConfirmResult> {
  const at = Date.now();
  const records = await readDecisions();
  const pending = records.find(
    (record): record is PendingRecord => record.type === "pending" && record.id === input.decisionId,
  );
  if (!pending) {
    return blocked("unknown_decision", "That quote is no longer in play. Ask for the comparison again.", { at });
  }

  // Confirming twice returns the reference that already exists rather than a second one.
  const bound = records.find(
    (record): record is BoundRecord => record.type === "bound" && record.id === pending.id,
  );
  if (bound) {
    return {
      status: "bound",
      reference: bound.reference,
      at: bound.at,
      decisionMs: pending.turnAt ? bound.at - pending.turnAt : null,
    };
  }
  if (!input.consent) {
    return blocked("consent_required", "Binding cover needs the same consent as a callback.", {
      at,
      turnId: pending.turnId,
      turnOk: pending.turnOk,
      turnAt: pending.turnAt,
      quote: pending.quote,
    });
  }
  if (at - pending.at > DECISION_WINDOW_MS) {
    return blocked(
      "expired_decision",
      "That quote is more than ten minutes old. Ask again so the figures are current.",
      { at, turnId: pending.turnId, turnOk: pending.turnOk, turnAt: pending.turnAt, quote: pending.quote },
    );
  }

  const reference = referenceFor();
  await appendDecision({ type: "bound", id: pending.id, at, consent: true, reference });
  await recordEvent({
    id: `bind:${reference}`,
    name: "bind_cover",
    at,
    turnId: pending.turnId ?? undefined,
    turnOk: pending.turnOk ?? undefined,
    productId: pending.quote.productId,
    category: pending.quote.category,
    monthlyZar: pending.quote.monthlyZar,
    reference,
    decisionMs: pending.turnAt ? at - pending.turnAt : undefined,
  });

  return { status: "bound", reference, at, decisionMs: pending.turnAt ? at - pending.turnAt : null };
}
