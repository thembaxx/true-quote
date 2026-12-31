import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import { insertEvent, store } from "@/lib/db";
import { searchCredit } from "@/lib/engine/credit";
import { searchCreditCard, searchCreditCards } from "@/lib/engine/credit-card";
import { searchHomeLoan } from "@/lib/engine/home-loan";
import { searchInsurance } from "@/lib/engine/insurance";
import { searchMedical } from "@/lib/engine/medical";
import type { AppEvent } from "@/lib/events";
import { recordEvent } from "@/lib/event-store";
import {
  creditCardLimitSearchSchema,
  creditCardSearchSchema,
  creditSearchSchema,
  homeLoanSearchSchema,
  insuranceSearchSchema,
  medicalSearchSchema,
} from "@/lib/inputs";
import { FIELDS, validateStep, type FieldId } from "@/lib/intake";
import { providerLockFields } from "@/lib/providers";
import { waitForTurn, type TurnRecord } from "@/lib/runs";
import type { RateRow } from "@/lib/verify/grounding";

/** A proposed quote must be confirmed inside this window, or the figures are stale. */
export const DECISION_WINDOW_MS = 10 * 60_000;

/**
 * Clock and id source for a decision write. Production uses the wall clock and
 * `crypto.randomUUID()`; the tear models (tests/tear) inject a deterministic
 * pair so expiry and double-confirm interleavings replay exactly. Defaults
 * keep every existing caller byte-identical in behaviour.
 */
export interface DecisionDeps {
  now?: () => number;
  idgen?: () => string;
}

const depsNow = (deps: DecisionDeps): number => deps.now?.() ?? Date.now();
const depsId = (deps: DecisionDeps): string => deps.idgen?.() ?? crypto.randomUUID();

export const quoteSchema = z.object({
  productId: z.string().min(1).max(80),
  category: z.enum(["medical", "insurance", "credit"]),
  provider: z.string().min(1).max(60),
  name: z.string().min(1).max(120),
  monthlyZar: z.number().min(0),
});

export type Quote = z.infer<typeof quoteSchema>;
export type QuoteCategory = Quote["category"];

/** Which credit engine a live panel's inputs belong to. */
export type CreditLiveKind = "personal-loan" | "credit-card" | "credit-card-limit" | "home-loan";

/** The inputs a live panel is showing, so the server can re-derive its rows. */
export const liveInputSchema = z.union([
  z.object({ category: z.literal("medical"), inputs: medicalSearchSchema }),
  z.object({ category: z.literal("insurance"), inputs: insuranceSearchSchema }),
  z.object({
    category: z.literal("credit"),
    liveKind: z.literal("personal-loan").optional(),
    inputs: creditSearchSchema,
  }),
  z.object({
    category: z.literal("credit"),
    liveKind: z.literal("credit-card"),
    inputs: creditCardSearchSchema,
  }),
  z.object({
    category: z.literal("credit"),
    liveKind: z.literal("credit-card-limit"),
    inputs: creditCardLimitSearchSchema,
  }),
  z.object({
    category: z.literal("credit"),
    liveKind: z.literal("home-loan"),
    inputs: homeLoanSearchSchema,
  }),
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
  /** Optional on records written before callbacks were stored. */
  callbackRequested?: boolean;
  /** Provider details supplied at lock time, keyed by intake field id. */
  details?: Record<string, string | number | boolean>;
}

type DecisionRecord = PendingRecord | BoundRecord;

export type BlockCode =
  | "unknown_turn"
  | "unverified_turn"
  | "unknown_product"
  | "price_mismatch"
  | "provider_mismatch"
  | "name_mismatch"
  | "category_mismatch"
  | "unknown_decision"
  | "expired_decision"
  | "consent_required"
  | "invalid_details";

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
  /** Whether the saved decision includes a request for one callback. */
  callbackRequested: boolean;
  /** Provider details stored with the decision, keyed by intake field id. */
  details?: Record<string, string | number | boolean>;
}

export type ProposeResult = Proposed | Blocked;
export type ConfirmResult = Bound | Blocked;

const cents = (amount: number): number => Math.round(amount * 100);

const normalise = (text: string): string => text.trim().replace(/\s+/g, " ").toLowerCase();

const rand = (amount: number): string => `R${amount.toLocaleString("en-ZA")}`;

/**
 * Writes one decision. Exported because the checks stage records through the same path
 * the app uses, including the expired proposal that exercises the window.
 */
export async function appendDecision(record: DecisionRecord): Promise<void> {
  insertDecision(store(), record);
}

/** The whole decision log, oldest first. Exported so the checks can read what was stored. */
export function readDecisionsFrom(db: DatabaseSync): DecisionRecord[] {
  const rows = db.prepare("SELECT body FROM decisions ORDER BY at, rowid").all() as {
    body: string;
  }[];
  return rows.map((row) => JSON.parse(row.body) as DecisionRecord);
}

/** Chat the pending proposal belongs to, for the route's ownership check. */
export function pendingDecisionChatId(decisionId: string): string | null {
  const row = store()
    .prepare("SELECT body FROM decisions WHERE id = ? AND type = 'pending'")
    .get(decisionId) as { body: string } | undefined;
  if (!row) return null;
  const pending = parseRecord<PendingRecord>(row.body);
  return pending && typeof pending.chatId === "string" ? pending.chatId : null;
}

/** A corrupt or legacy row reads as absent (fail-closed) instead of throwing on the hot path. */
function parseRecord<T>(body: string): T | null {
  try {
    return JSON.parse(body) as T;
  } catch {
    return null;
  }
}

function insertDecision(db: DatabaseSync, record: DecisionRecord): void {
  db.prepare(
    "INSERT OR REPLACE INTO decisions (id, type, at, reference, body) VALUES (?, ?, ?, ?, ?)",
  ).run(
    record.id,
    record.type,
    record.at,
    record.type === "bound" ? record.reference : null,
    JSON.stringify(record),
  );
}

/**
 * Inserts a bound row without REPLACE: the reference carries a UNIQUE index, and REPLACE
 * semantics would silently delete whichever existing bound row a colliding reference hit.
 * Returns false on a reference collision so the caller can mint another reference; any
 * other failure throws and rolls the confirm transaction back.
 */
function insertBoundDecision(db: DatabaseSync, record: BoundRecord): boolean {
  try {
    db.prepare("INSERT INTO decisions (id, type, at, reference, body) VALUES (?, ?, ?, ?, ?)").run(
      record.id,
      record.type,
      record.at,
      record.reference,
      JSON.stringify(record),
    );
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes("UNIQUE constraint failed")) return false;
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
      category: live.category,
    }));
  }
  if (live.category === "insurance") {
    return searchInsurance(live.inputs).quotes.map((quote) => ({
      productId: quote.planId,
      provider: quote.provider,
      name: quote.plan,
      monthlyZar: quote.monthlyPremiumZar,
      finePrintCatch: quote.finePrintCatch,
      category: live.category,
    }));
  }
  if ("liveKind" in live && live.liveKind === "credit-card-limit") {
    return searchCreditCards(live.inputs).options.map((option) => ({
      productId: option.offerId,
      provider: option.lender,
      name: option.product,
      monthlyZar: option.monthlyFeeZar,
      finePrintCatch: option.finePrintCatch,
      category: live.category,
    }));
  }
  if ("liveKind" in live && live.liveKind === "credit-card") {
    return searchCreditCard(live.inputs).options.map((option) => ({
      productId: option.offerId,
      provider: option.lender,
      name: option.product,
      monthlyZar: option.monthlyPaymentZar,
      finePrintCatch: option.finePrintCatch,
      category: live.category,
    }));
  }
  if ("liveKind" in live && live.liveKind === "home-loan") {
    return searchHomeLoan(live.inputs).options.map((option) => ({
      productId: option.offerId,
      provider: option.lender,
      name: option.product,
      monthlyZar: option.monthlyTotalZar,
      finePrintCatch: option.finePrintCatch,
      category: live.category,
    }));
  }
  return searchCredit(live.inputs).options.map((option) => ({
    productId: option.offerId,
    provider: option.lender,
    name: option.product,
    monthlyZar: option.monthlyTotalZar,
    finePrintCatch: option.finePrintCatch,
    category: live.category,
  }));
}

function referenceFor(at: number, deps: DecisionDeps): string {
  // 48 bits of randomness (12 hex chars): collision odds stay negligible across a whole
  // store's binds, and insertBoundDecision's retry-on-conflict covers the tail regardless.
  const random = depsId(deps).replace(/-/g, "").slice(0, 12).toUpperCase();
  return `CC-${new Date(at).getFullYear()}-${random}`;
}

async function blocked(
  code: BlockCode,
  message: string,
  context: {
    deps?: DecisionDeps;
    at: number;
    turnId?: string | null;
    turnOk?: boolean | null;
    quote?: Quote;
    turnAt?: number | null;
    chatId?: string;
    decisionId?: string;
    /** Refusals with no server-side evidence behind them are answered, not recorded. */
    record?: boolean;
  },
): Promise<Blocked> {
  if (context.record !== false) {
    await recordEvent({
      id: `blocked:${depsId(context.deps ?? {})}`,
      name: "lock_blocked",
      at: context.at,
      code,
      turnId: context.turnId ?? undefined,
      turnOk: context.turnOk ?? undefined,
      productId: context.quote?.productId,
      category: context.quote?.category,
      monthlyZar: context.quote?.monthlyZar,
      decisionMs: context.turnAt ? context.at - context.turnAt : undefined,
      chatId: context.chatId,
      decisionId: context.decisionId,
    });
  }
  return { status: "blocked", code, message };
}

/**
 * Checks a quote against the evidence for the turn that showed it, then records the
 * decision. The browser cannot lock a figure the server did not see.
 */
export async function proposeDecision(
  request: {
    chatId: string;
    turnId?: string;
    quote: Quote;
    live?: LiveInput;
  },
  deps: DecisionDeps = {},
): Promise<ProposeResult> {
  const at = depsNow(deps);
  const { quote } = request;
  const turn: TurnRecord | null = request.turnId ? await waitForTurn(request.turnId) : null;

  // Refusals with no server evidence behind them (an unknown turn, a product no row priced)
  // are answered but not recorded: recording them would let any unauthenticated caller grow
  // the event log at will with caller-chosen ids and figures.
  if (request.turnId && (!turn || turn.chatId !== request.chatId)) {
    return blocked(
      "unknown_turn",
      "That answer is not on the server record, so its figures cannot be shortlisted. Ask for the comparison again.",
      { at, deps, turnId: request.turnId, quote, chatId: request.chatId, record: false },
    );
  }
  if (turn && !turn.ok) {
    const reason = turn.aborted
      ? "That reply was cut off before it finished"
      : "The rate table did not back every figure in that answer";
    return blocked(
      "unverified_turn",
      `${reason}, so nothing in it can be shortlisted. Ask again and check what follows.`,
      {
        at,
        deps,
        turnId: turn.turnId,
        turnOk: turn.ok,
        turnAt: turn.at,
        quote,
        chatId: request.chatId,
      },
    );
  }

  const rows = request.live ? liveRows(request.live) : (turn?.rows ?? []);
  const row = rows.find((candidate) => candidate.productId === quote.productId);
  if (!row) {
    return blocked(
      "unknown_product",
      "That product was never priced in this comparison, so there is no rate-table row to shortlist against.",
      {
        at,
        deps,
        turnId: turn?.turnId,
        turnOk: turn?.ok,
        turnAt: turn?.at,
        quote,
        chatId: request.chatId,
        record: turn !== null,
      },
    );
  }
  if (cents(row.monthlyZar) !== cents(quote.monthlyZar)) {
    return blocked(
      "price_mismatch",
      `The rate table prices ${row.provider} ${row.name} at ${rand(row.monthlyZar)} a month, not ${rand(quote.monthlyZar)}. Shortlisting this card would post a figure that does not exist.`,
      {
        at,
        deps,
        turnId: turn?.turnId,
        turnOk: turn?.ok,
        turnAt: turn?.at,
        quote,
        chatId: request.chatId,
      },
    );
  }
  if (normalise(row.provider) !== normalise(quote.provider)) {
    return blocked(
      "provider_mismatch",
      `The rate table lists this product under ${row.provider}, not ${quote.provider}.`,
      {
        at,
        deps,
        turnId: turn?.turnId,
        turnOk: turn?.ok,
        turnAt: turn?.at,
        quote,
        chatId: request.chatId,
      },
    );
  }
  if (normalise(row.name) !== normalise(quote.name)) {
    return blocked(
      "name_mismatch",
      `The rate table calls this product ${row.name}, not ${quote.name}.`,
      {
        at,
        deps,
        turnId: turn?.turnId,
        turnOk: turn?.ok,
        turnAt: turn?.at,
        quote,
        chatId: request.chatId,
      },
    );
  }
  if (row.category && row.category !== quote.category) {
    return blocked(
      "category_mismatch",
      `That product is priced from the ${row.category} table, not ${quote.category}.`,
      {
        at,
        deps,
        turnId: turn?.turnId,
        turnOk: turn?.ok,
        turnAt: turn?.at,
        quote,
        chatId: request.chatId,
      },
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
    id: depsId(deps),
    chatId: request.chatId,
    at,
    turnId: turn?.turnId ?? null,
    turnAt: turn?.at ?? null,
    turnOk: turn?.ok ?? null,
    evidence: request.live ? "live" : "turn",
    quote: canonical,
  };
  const lockEvent: AppEvent = {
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
    chatId: pending.chatId,
    decisionId: pending.id,
  };

  // The proposal and the lock event are one write: a log that counted a lock the
  // decision table never stored would overstate the loop.
  const db = store();
  db.exec("BEGIN IMMEDIATE");
  try {
    insertDecision(db, pending);
    insertEvent(db, lockEvent);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }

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

type ConfirmOutcome =
  | {
      status: "bound";
      reference: string;
      at: number;
      decisionMs: number | null;
      callbackRequested: boolean;
      details?: Record<string, string | number | boolean>;
    }
  | { status: "blocked"; code: BlockCode; message: string; pending: PendingRecord | null };

/**
 * Keeps only details the provider actually uses, and validates each one with
 * the same field validators the intake card runs. The browser sends raw values;
 * labels and limits are decided here.
 */
function normaliseLockDetails(
  provider: string,
  details: Record<string, string | number | boolean> | undefined,
):
  | { ok: true; details: Record<string, string | number | boolean> }
  | { ok: false; message: string } {
  if (!details || Object.keys(details).length === 0) return { ok: true, details: {} };
  const allowed = new Set(providerLockFields(provider));
  const clean: Record<string, string | number | boolean> = {};
  for (const [id, value] of Object.entries(details)) {
    const field = id as FieldId;
    if (!(id in FIELDS) || !allowed.has(field)) {
      return { ok: false, message: `${id} is not a detail ${provider} uses.` };
    }
    const error = validateStep(field, value);
    if (error) return { ok: false, message: error.message };
    clean[id] = value;
  }
  return { ok: true, details: clean };
}

/**
 * Reads the pending row, checks the window and writes the bind inside one transaction.
 * Two taps on the same quote cannot both issue a reference: the second one sees the row
 * the first committed and returns it.
 */
function decideConfirm(
  db: DatabaseSync,
  decisionId: string,
  consent: boolean,
  callbackRequested: boolean,
  details: Record<string, string | number | boolean> | undefined,
  at: number,
  deps: DecisionDeps = {},
): ConfirmOutcome {
  db.exec("BEGIN IMMEDIATE");
  try {
    const pendingRow = db
      .prepare("SELECT body FROM decisions WHERE id = ? AND type = 'pending'")
      .get(decisionId) as { body: string } | undefined;
    const pending = pendingRow ? parseRecord<PendingRecord>(pendingRow.body) : null;

    let outcome: ConfirmOutcome;
    if (!pending) {
      outcome = {
        status: "blocked",
        code: "unknown_decision",
        message: "That quote is no longer in play. Ask for the comparison again.",
        pending: null,
      };
    } else {
      // Confirming twice returns the reference that already exists rather than a second one.
      const boundRow = db
        .prepare("SELECT body FROM decisions WHERE id = ? AND type = 'bound'")
        .get(decisionId) as { body: string } | undefined;
      const bound = boundRow ? parseRecord<BoundRecord>(boundRow.body) : null;
      const decisionMs = pending.turnAt ? at - pending.turnAt : null;

      if (bound) {
        // Idempotent re-confirm returns the same reference indefinitely (the person already
        // holds it), but the lock details are only handed back inside the decision window:
        // after that the decision id alone must not keep serving them.
        outcome = {
          status: "bound",
          reference: bound.reference,
          at: bound.at,
          decisionMs: pending.turnAt ? bound.at - pending.turnAt : null,
          callbackRequested: bound.callbackRequested === true,
          details: at - pending.at > DECISION_WINDOW_MS ? undefined : bound.details,
        };
      } else if (!consent) {
        outcome = {
          status: "blocked",
          code: "consent_required",
          message: "Binding cover needs the same consent as a callback.",
          pending,
        };
      } else if (at - pending.at > DECISION_WINDOW_MS) {
        outcome = {
          status: "blocked",
          code: "expired_decision",
          message: "That quote is more than ten minutes old. Ask again so the figures are current.",
          pending,
        };
      } else {
        const checked = normaliseLockDetails(pending.quote.provider, details);
        if (!checked.ok) {
          outcome = {
            status: "blocked",
            code: "invalid_details",
            message: checked.message,
            pending,
          };
        } else {
          // Mint until the reference inserts cleanly: a collision retries with a fresh
          // reference instead of replacing (deleting) the other customer's bound row.
          let reference: string | null = null;
          for (let attempt = 0; attempt < 8 && reference === null; attempt++) {
            const candidate = referenceFor(at, deps);
            const inserted = insertBoundDecision(db, {
              type: "bound",
              id: pending.id,
              at,
              consent: true,
              reference: candidate,
              callbackRequested,
              details: checked.details,
            });
            if (inserted) reference = candidate;
          }
          if (reference === null) {
            throw new Error("Could not mint a unique policy reference.");
          }
          insertEvent(db, {
            id: `bind:${reference}`,
            name: "bind_cover",
            at,
            turnId: pending.turnId ?? undefined,
            turnOk: pending.turnOk ?? undefined,
            productId: pending.quote.productId,
            category: pending.quote.category,
            monthlyZar: pending.quote.monthlyZar,
            reference,
            decisionMs: decisionMs ?? undefined,
            callbackRequested,
            chatId: pending.chatId,
            decisionId: pending.id,
          });
          outcome = {
            status: "bound",
            reference,
            at,
            decisionMs,
            callbackRequested,
            details: checked.details,
          };
        }
      }
    }

    db.exec("COMMIT");
    return outcome;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

/** Records the human decision. The reference is issued here, never by the browser. */
export async function confirmDecision(
  input: {
    decisionId: string;
    consent: boolean;
    callbackRequested?: boolean;
    details?: Record<string, string | number | boolean>;
  },
  deps: DecisionDeps = {},
): Promise<ConfirmResult> {
  const at = depsNow(deps);
  const outcome = decideConfirm(
    store(),
    input.decisionId,
    input.consent,
    input.callbackRequested === true,
    input.details,
    at,
    deps,
  );

  if (outcome.status === "blocked") {
    return blocked(outcome.code, outcome.message, {
      at,
      deps,
      turnId: outcome.pending?.turnId,
      turnOk: outcome.pending?.turnOk,
      turnAt: outcome.pending?.turnAt,
      quote: outcome.pending?.quote,
      chatId: outcome.pending?.chatId,
      decisionId: outcome.pending?.id,
      // An unknown decision id has no evidence behind it; answering without recording keeps
      // unauthenticated callers from growing the event log with invented ids at will.
      record: outcome.pending !== null,
    });
  }

  return {
    status: "bound",
    reference: outcome.reference,
    at: outcome.at,
    decisionMs: outcome.decisionMs,
    callbackRequested: outcome.callbackRequested,
    details: outcome.details,
  };
}
