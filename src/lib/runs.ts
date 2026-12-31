import { annualProof } from "./annual-proof";
import { annualProvenance, releaseAnnualTurn } from "./annual-revisions";
import { mkdir, open, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { applySpecPatch, type Spec } from "@json-render/core";
import { dataDir } from "@/lib/data-dir";
import { redactText } from "@/lib/redact";
import { insertEvent, store } from "@/lib/db";
import { readGrounding, verifySpec, type CheckPart, type RateRow } from "@/lib/verify/grounding";
import { resolveAnswerSpec } from "@/lib/answer-evidence";
import { PRODUCTS } from "@/lib/products";

/** Journals. Streams stay JSONL frames on disk; turns and events live in the store. */
const streamsDir = (): string => join(dataDir(), "streams");

/**
 * How many bytes of frames travel in one write. Small enough that a reconnecting browser
 * sees fresh frames promptly, large enough that a 2 000 frame answer is a few dozen writes
 * instead of 2 000 open/close pairs.
 */
const FLUSH_BYTES = 16 * 1024;

/** Ids become file names and URL parameters, so only a conservative alphabet is allowed. */
export function isSafeId(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(value);
}

export function streamFile(chatId: string): string {
  return join(streamsDir(), `${chatId}.sse`);
}

export function doneFile(chatId: string): string {
  return join(streamsDir(), `${chatId}.done`);
}

/** Which path produced the turn: gate card, deterministic fast path, or model. */
export type TurnPath = "gate" | "deterministic" | "model";

/** One finished assistant turn, as the server saw it. */
export interface TurnRecord {
  turnId: string;
  chatId: string;
  at: number;
  ok: boolean;
  figures: number;
  traced: number;
  calls: number;
  errorCount: number;
  /** The rate-table rows the turn carried, so a lock can be checked later. */
  rows: RateRow[];
  annualProof?: string;
  annual?: ReturnType<typeof annualProvenance>;
  /** True when the reply was cut short, so its figures are not evidence of anything. */
  aborted?: boolean;
  /** Desk category the turn priced, when it priced exactly one (plan 037 signals). */
  category?: string;
  /** How the turn was produced; absent on rows journalled before this field existed. */
  path?: TurnPath;
  /** Wall-clock answer time in ms, request start to journal end. */
  durationMs?: number;
  /**
   * The turn asked about hospital/provider networks (plan 037 concierge
   * demand signal). A boolean classification only: the question text itself
   * is never journalled, so network demand stays measurable without
   * retaining what the person asked.
   */
  network?: boolean;
}

/** The chunk shape the journal reads, kept structural so it does not track the SDK types. */
export interface RunChunk {
  type: string;
  id?: string;
  delta?: string;
  messageId?: string;
  finishReason?: string;
  toolCallId?: string;
  toolName?: string;
  output?: unknown;
  /** Raw input is never persisted; journalChunkForDisk replaces it with {}. */
  input?: unknown;
  data?: unknown;
  errorText?: string;
}

interface Evidence {
  turnId: string | null;
  spec: Spec | null;
  parts: CheckPart[];
  toolNames: Map<string, string>;
  aborted: boolean;
}

/** Rebuilds the spec and tool results from the chunks the browser already received. */
function apply(chunk: RunChunk, evidence: Evidence): void {
  switch (chunk.type) {
    case "start":
      if (
        evidence.turnId === null &&
        typeof chunk.messageId === "string" &&
        chunk.messageId !== ""
      ) {
        evidence.turnId = chunk.messageId.slice(0, 200);
      }
      return;
    case "data-spec": {
      const data = chunk.data as { type?: unknown; patch?: unknown } | null;
      if (data?.type !== "patch" || typeof data.patch !== "object" || data.patch === null) return;
      const spec: Spec = evidence.spec ?? { root: "", elements: {} };
      try {
        evidence.spec = applySpecPatch(spec, data.patch as Parameters<typeof applySpecPatch>[1]);
      } catch {
        // A malformed patch never reached a card, and verifySpec reports what it found.
      }
      return;
    }
    case "tool-input-available":
      if (typeof chunk.toolCallId === "string" && typeof chunk.toolName === "string") {
        evidence.toolNames.set(chunk.toolCallId, chunk.toolName);
      }
      return;
    case "tool-output-available": {
      const name =
        typeof chunk.toolCallId === "string" ? evidence.toolNames.get(chunk.toolCallId) : undefined;
      if (name) evidence.parts.push({ type: `tool-${name}`, output: chunk.output });
      return;
    }
    case "abort":
      evidence.aborted = true;
      break;
    case "error":
      // A cut-short reply is not evidence, even if the cards it managed to emit look fine.
      evidence.aborted = true;
      console.error(
        `[run] turn ${evidence.turnId ?? "?"} stream error: ${String(chunk.errorText ?? "unknown").slice(0, 300)}`,
      );
      return;
    case "finish":
      if (chunk.finishReason === "error") evidence.aborted = true;
      return;
  }
}

interface TurnMeta {
  category?: string;
  path?: TurnPath;
  builderOnly?: boolean;
  startedAtMs?: number;
  network?: boolean;
}

/** Category derived from the tools the turn actually called, when they agree. */
function categoryFromEvidence(evidence: Evidence): string | undefined {
  const categories = new Set<string>();
  for (const toolName of evidence.toolNames.values()) {
    if (toolName === "simulateOutOfPocket" || toolName === "planMedicalYear") {
      categories.add("medical");
      continue;
    }
    const product = PRODUCTS.find((def) => def.tool === toolName);
    if (product) categories.add(product.category);
  }
  return categories.size === 1 ? [...categories][0] : undefined;
}

function turnFrom(
  chatId: string,
  evidence: Evidence,
  at: number,
  meta: TurnMeta = {},
): TurnRecord | null {
  if (evidence.turnId === null) return null;
  let report = verifySpec(evidence.spec, evidence.parts);
  // The spec of record is resolved by the shared builder (built primacy,
  // valid model extras grafted) — the same resolution the browser renders —
  // so the recorded turn and the shown cards stay the same evidence.
  if (!evidence.aborted) {
    const effective = resolveAnswerSpec(evidence.spec, evidence.parts, {
      builderOnly: meta.builderOnly,
    });
    if (effective && effective !== evidence.spec) {
      const effectiveReport = verifySpec(effective, evidence.parts);
      if (effectiveReport.ok && effectiveReport.figures > 0) {
        if (!report.ok) {
          console.info(
            `[deterministic-spec] turn ${evidence.turnId}: model spec failed grounding, rebuilt from tool results`,
          );
        }
        report = effectiveReport;
      }
    }
    // Builder-only enforcement at the journal (the lock evidence): a priced
    // turn counts as verified only when the built spec itself verifies.
    // Gate turns carry no tool parts and no figures, so they are exempt:
    // their cards are already deterministic server output.
    if (meta.builderOnly && (evidence.parts.length > 0 || report.figures > 0)) {
      const effective = resolveAnswerSpec(evidence.spec, evidence.parts, {
        builderOnly: true,
      });
      const effectiveReport = effective ? verifySpec(effective, evidence.parts) : null;
      report =
        effectiveReport?.ok && effectiveReport.figures > 0
          ? effectiveReport
          : { ...report, ok: false };
    }
  }
  const grounding = readGrounding(evidence.parts);
  return {
    turnId: evidence.turnId,
    chatId,
    at,
    ok: report.ok && !evidence.aborted,
    figures: report.figures,
    traced: report.traced,
    calls: report.calls,
    errorCount: report.errors.length + (evidence.aborted ? 1 : 0),
    rows: [...grounding.rows.values()],
    annualProof:
      report.ok && !evidence.aborted ? annualProof(evidence.turnId, evidence.parts) : undefined,
    annual: annualProvenance(evidence.turnId) ?? undefined,
    aborted: evidence.aborted,
    category: meta.category ?? categoryFromEvidence(evidence),
    path: meta.path,
    durationMs:
      meta.startedAtMs !== undefined && at >= meta.startedAtMs ? at - meta.startedAtMs : undefined,
    network: meta.network,
  };
}

export function insertTurn(db: DatabaseSync, turn: TurnRecord): void {
  db.prepare("INSERT OR REPLACE INTO turns (turn_id, chat_id, at, body) VALUES (?, ?, ?, ?)").run(
    turn.turnId,
    turn.chatId,
    turn.at,
    JSON.stringify(turn),
  );
}

/** Records a finished turn on its own, for a caller that has no event to commit with it. */
export async function recordTurn(turn: TurnRecord): Promise<void> {
  insertTurn(store(), turn);
}

/**
 * The turn and the event that counts it are one commitment: a log that counts a
 * turn the journal never stored would overstate the loop, so both rows or neither.
 */
function commitTurn(turn: TurnRecord): void {
  const db = store();
  db.exec("BEGIN IMMEDIATE");
  try {
    insertTurn(db, turn);
    insertEvent(db, {
      id: `turn:${turn.turnId}`,
      name: "turn_end",
      at: turn.at,
      turnId: turn.turnId,
      chatId: turn.chatId,
      turnOk: turn.ok,
      figures: turn.figures,
      traced: turn.traced,
      calls: turn.calls,
      errorCount: turn.errorCount,
      category: turn.category,
    });
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

const DEFAULT_RETENTION_DAYS = 30;

export function journalRetentionDays(value: string | undefined): number {
  const parsed = Number.parseInt(value ?? "", 10);
  if (!Number.isFinite(parsed)) return DEFAULT_RETENTION_DAYS;
  return Math.min(Math.max(parsed, 1), 365);
}

/**
 * Deletes journal stream files and every store table's aged rows: turns,
 * decisions and events alike. Turns are evidence for locks, and locks
 * expire in minutes, so a month-old turn has no remaining use — keeping it
 * (or the decision details and events recorded against it) only grows the
 * store that holds redacted-but-sensitive intake data. Saved quotes expire
 * on the same window client-side, so server rows older than it support
 * nothing reachable. Runs at process start and then daily, kicked off from
 * openRunJournal, so a long-lived process keeps pruning.
 */
export async function pruneJournalRetention(
  nowMs: number = Date.now(),
  retentionDays: number = journalRetentionDays(process.env.JOURNAL_RETENTION_DAYS),
): Promise<{
  files: number;
  turns: number;
  decisions: number;
  events: number;
  annualRequests: number;
  owners: number;
}> {
  const cutoff = nowMs - retentionDays * 24 * 60 * 60 * 1000;
  let files = 0;
  try {
    const entries = await readdir(streamsDir());
    for (const entry of entries) {
      if (!entry.endsWith(".sse") && !entry.endsWith(".done")) continue;
      const path = `${streamsDir()}/${entry}`;
      const info = await stat(path).catch(() => null);
      if (info && info.mtimeMs < cutoff) {
        await rm(path, { force: true });
        files += 1;
      }
    }
  } catch {
    // No streams directory yet: nothing to prune.
  }
  const db = store();
  const deleted = (table: string): number =>
    Number(
      (
        db.prepare(`DELETE FROM ${table} WHERE at < ?`).run(cutoff) as {
          changes?: number | bigint;
        }
      ).changes ?? 0,
    );
  // A bound row is confirmed minutes after its pending row, so pruning each by its own
  // timestamp leaves the bound sibling (provider details included) alive in the gap — and
  // erasure cannot find it there, since it carries no chat id. Expire both together.
  let boundSiblings = 0;
  const expiredPending = db
    .prepare("SELECT id FROM decisions WHERE type = 'pending' AND at < ?")
    .all(cutoff) as { id: string }[];
  if (expiredPending.length > 0) {
    const deleteBound = db.prepare("DELETE FROM decisions WHERE id = ? AND type = 'bound'");
    for (const row of expiredPending) {
      boundSiblings += Number(
        (deleteBound.run(row.id) as { changes?: number | bigint }).changes ?? 0,
      );
    }
  }
  return {
    files,
    turns: deleted("turns"),
    decisions: boundSiblings + deleted("decisions"),
    events: deleted("events"),
    annualRequests: deleted("annual_requests"),
    owners: deleted("chat_owners"),
  };
}

const RETENTION_INTERVAL_MS = 24 * 60 * 60 * 1000;
let retentionScheduleStarted = false;
/** Starts the process-wide daily retention sweep; safe to call more than once. */
export function startRetention(): void {
  if (retentionScheduleStarted) return;
  retentionScheduleStarted = true;
  const prune = (): void => {
    void pruneJournalRetention().catch((error: unknown) => {
      console.error("journal retention prune failed", error);
    });
  };
  prune();
  const timer = setInterval(prune, RETENTION_INTERVAL_MS);
  // A background timer must never hold a short-lived process open.
  if (typeof timer === "object" && "unref" in timer) timer.unref();
}

/** Every turn, oldest first. Exported so the checks can assert on the journal itself. */
export function readTurnsFrom(db: DatabaseSync): TurnRecord[] {
  const rows = db.prepare("SELECT body FROM turns ORDER BY at, rowid").all() as { body: string }[];
  return rows.map((row) => JSON.parse(row.body) as TurnRecord);
}

/** The indexed lookup a lock waits on, instead of a scan of every turn ever recorded. */
export async function readTurn(turnId: string): Promise<TurnRecord | null> {
  const row = store().prepare("SELECT body FROM turns WHERE turn_id = ?").get(turnId) as
    | { body: string }
    | undefined;
  if (!row) return null;
  try {
    return JSON.parse(row.body) as TurnRecord;
  } catch {
    // A corrupt row reads as an unknown turn (fail-closed) rather than throwing on a lock.
    return null;
  }
}

/**
 * The journal is written as the stream is consumed, so it can lag the browser by a
 * few milliseconds. A decision waits briefly rather than rejecting a fresh turn.
 */
export async function waitForTurn(turnId: string, timeoutMs = 1500): Promise<TurnRecord | null> {
  const deadline = Date.now() + timeoutMs;
  while (true) {
    const turn = await readTurn(turnId);
    if (turn || Date.now() >= deadline) return turn;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

export interface RunJournal {
  readonly chatId: string;
  push(chunk: RunChunk): Promise<void>;
  end(): Promise<TurnRecord | null>;
  abort(): Promise<void>;
}

export interface RunJournalOptions {
  /**
   * Exact strings to mask in the replay log before they reach disk. The turn
   * record is built from the raw chunks first, so redaction never changes what
   * the rate-table evidence says; it only keeps the value out of the file the
   * browser can replay.
   */
  redact?: readonly string[];
  /**
   * Clock for the recorded turn's timestamp. Defaults to the wall clock; the
   * tear models (tests/tear) inject a fixed/stepped clock so retention and
   * erasure interleavings replay exactly.
   */
  now?: () => number;
  /** Set false to skip the process-wide retention kickoff (throwaway stores). */
  startRetention?: boolean;
  /** Category the route selected for this turn, when it selected exactly one. */
  category?: string;
  /** How this turn is being produced (gate, deterministic fast path, or model). */
  path?: TurnPath;
  /** Builder-only kill switch state: no grafting, no model-spec fallback. */
  builderOnly?: boolean;
  /** Request start (ms epoch) so the turn records its answer duration. */
  startedAtMs?: number;
  /** Whether the turn asked about networks, as a boolean classification only. */
  network?: boolean;
}

/**
 * Tool-argument fields that carry the person's own figures. Tool outputs echo their
 * arguments under `inputs`, and budgets derive from income, so writing chunks verbatim
 * would keep a month of household finances in the replay log — the labelled-string
 * redaction in options.redact cannot see bare numbers.
 */
const SENSITIVE_JOURNAL_KEYS = new Set([
  "dateOfBirth",
  "ageYears",
  "childAges",
  "creditableCoverYears",
  "chronicMonthlyZar",
  "monthlyIncomeZar",
  "monthlyBudgetZar",
  "maxMonthlyBudgetZar",
  "balanceZar",
  "monthlyPaymentZar",
  "desiredLimitZar",
  "principalZar",
  "sumInsuredZar",
]);

function redactSensitiveValues(value: unknown, secrets: readonly string[], depth = 0): unknown {
  // Never persist an unexamined subtree. Mask prose before serialization so
  // matching digits in a numeric offer cannot corrupt the replay frame.
  if (depth > 64) return "[redacted]";
  if (typeof value === "string") return redactText(value, secrets);
  if (Array.isArray(value))
    return value.map((entry) => redactSensitiveValues(entry, secrets, depth + 1));
  if (typeof value !== "object" || value === null) return value;
  const out: Record<string, unknown> = {};
  for (const [key, inner] of Object.entries(value)) {
    out[key] = SENSITIVE_JOURNAL_KEYS.has(key)
      ? "[redacted]"
      : redactSensitiveValues(inner, secrets, depth + 1);
  }
  return out;
}

/**
 * The chunk as it may reach disk. Evidence is built from the raw chunk first (apply runs
 * before this), so stripping tool inputs and the echoed `inputs` block here changes only
 * what the replay log retains — never what the turn is verified or locked against.
 */
function journalChunkForDisk(chunk: RunChunk, secrets: readonly string[]): unknown {
  const copy: Record<string, unknown> = { ...(chunk as unknown as Record<string, unknown>) };
  if (chunk.type === "tool-input-available") copy.input = {};
  if (chunk.type === "tool-input-delta") {
    if (typeof copy.inputTextDelta === "string") copy.inputTextDelta = "";
    if (typeof copy.delta === "string") copy.delta = "";
  }
  if (typeof copy.output === "object" && copy.output !== null && !Array.isArray(copy.output)) {
    const output: Record<string, unknown> = { ...(copy.output as Record<string, unknown>) };
    delete output.inputs;
    // Engine assumption prose restates the person's care mix and spend. Numeric
    // option rows are sufficient for independent journal replay.
    delete output.assumptions;
    copy.output = output;
  }
  return redactSensitiveValues(copy, secrets);
}

/** One live journal per chat per store: a second concurrent run would truncate and interleave frames. */
const activeJournals = new Map<string, symbol>();

/** Opens the replay log for a chat and clears whatever the previous turn left there. */
export async function openRunJournal(
  chatId: string,
  options: RunJournalOptions = {},
): Promise<RunJournal> {
  const file = streamFile(chatId);
  const done = doneFile(chatId);
  const lockKey = resolve(file);
  if (activeJournals.has(lockKey)) {
    throw new Error("A run is already in progress for this comparison.");
  }
  const owner = Symbol(lockKey);
  activeJournals.set(lockKey, owner);
  const releaseLock = () => {
    if (activeJournals.get(lockKey) === owner) {
      activeJournals.delete(lockKey);
    }
  };
  let handle: Awaited<ReturnType<typeof open>>;
  let journalIno = 0;
  try {
    if (options.startRetention !== false) startRetention();
    await mkdir(streamsDir(), { recursive: true, mode: 0o700 });
    await writeFile(file, "", "utf8");
    await rm(done, { force: true });

    // A stream of small frames is one file, not one file open per frame. Frames collect in
    // `buffer` and reach the handle in one write per FLUSH_BYTES, which keeps the journal off
    // the critical path: the browser never waits for the disk, and the file keeps the exact
    // byte order a reader replays. The buffer is bounded, so backpressure survives.
    handle = await open(file, "w", 0o600);
    journalIno = (await handle.stat()).ino;
  } catch (error) {
    releaseLock();
    throw error;
  }

  const evidence: Evidence = {
    turnId: null,
    spec: null,
    parts: [],
    toolNames: new Map(),
    aborted: false,
  };
  let buffer = "";
  const secrets = (options.redact ?? [])
    .filter((s) => s.trim().length >= 4)
    .sort((a, b) => b.length - a.length);
  const tails = new Map<string, string>();
  function append(chunk: RunChunk) {
    buffer += `data: ${JSON.stringify(journalChunkForDisk(chunk, secrets))}\n\n`;
  }

  // A model can split a date or income anywhere, even between two digits.
  // Hold only a possible secret prefix, independently for interleaved parts.
  function appendStreamChunk(chunk: RunChunk) {
    const part = /^(text|reasoning)-(delta|end)$/.exec(chunk.type);
    if (!part || !secrets.length) return append(chunk);
    const key = `${part[1]}:${chunk.id ?? ""}`;
    const tail = tails.get(key) ?? "";
    tails.delete(key);
    if (part[2] === "end") {
      if (tail) append({ type: `${part[1]}-delta`, id: chunk.id, delta: tail });
      return append(chunk);
    }
    const text = tail + (chunk.delta ?? "");
    // Consume complete matches longest first. Defer an ambiguous suffix
    // until the next delta distinguishes e.g. R4500 from R45000.
    let safe = "";
    for (let i = 0; i < text.length;) {
      const match = secrets.find((secret) =>
        text.length - i < secret.length
          ? secret.startsWith(text.slice(i))
          : text.startsWith(secret, i),
      );
      if (!match) {
        safe += text[i++];
      } else if (i + match.length > text.length) {
        tails.set(key, text.slice(i));
        break;
      } else {
        safe += "[redacted]";
        i += match.length;
      }
    }
    if (safe) append({ ...chunk, delta: safe });
  }
  let writing: Promise<void> = Promise.resolve();
  let closed = false;

  const flush = (): Promise<void> => {
    if (buffer === "") return writing;
    const payload = buffer;
    buffer = "";
    writing = writing.then(async () => {
      await handle.write(payload, null, "utf8");
    });
    return writing;
  };

  return {
    chatId,
    push(chunk) {
      apply(chunk, evidence);
      appendStreamChunk(chunk);
      return buffer.length >= FLUSH_BYTES ? flush() : writing;
    },
    async end() {
      try {
        await flush();
        await handle.write("data: [DONE]\n\n", null, "utf8");
        closed = true;
        await handle.close();
        // Erasure unlinks the journal file mid-run; finishing afterwards must not resurrect
        // it (the .done marker, or the turn and event rows) for a chat already erased. The
        // inode check catches replacement too, where the platform reports one.
        let erased = false;
        try {
          const now = await stat(file);
          erased = journalIno !== 0 && now.ino !== 0 && now.ino !== journalIno;
        } catch {
          erased = true;
        }
        if (erased) return null;
        await writeFile(done, "", { encoding: "utf8", mode: 0o600 });

        const turn = turnFrom(chatId, evidence, options.now?.() ?? Date.now(), options);
        if (!turn) return null;
        // The live route binds the claimed request to the generated message id.
        // Replaying its disk journal must never claim or rebind a revision.
        commitTurn(turn);
        return turn;
      } finally {
        if (!closed) {
          await writing.catch(() => {});
          closed = true;
          await handle.close().catch(() => {});
        }
        releaseLock();
      }
    },
    async abort() {
      if (activeJournals.get(lockKey) !== owner) {
        buffer = "";
        if (!closed) {
          await writing.catch(() => {});
          closed = true;
          await handle.close().catch(() => {});
        }
        return;
      }
      try {
        // Nothing buffered is worth keeping, and the handle must not outlive the run.
        const wasClosed = closed;
        buffer = "";
        await writing.catch(() => {});
        if (!closed) {
          closed = true;
          await handle.close().catch(() => {});
        }
        // Ownership of the chat slot is released only after cleanup below:
        // releasing it before the stat/commit wait would let a reopened
        // journal truncate this same stream file (same inode) and then have
        // its file removed by this abort.
        // Journal ratchet (plan 037): a cut-short turn must not vanish from the
        // record, or failed turns understate the revert rate and never become
        // grounding fixtures. Record it as a failed, aborted turn, unless the
        // chat was erased mid-run (the inode check end() uses): an erased chat
        // stays erased, turn row included.
        if (!wasClosed && evidence.turnId !== null) {
          try {
            releaseAnnualTurn(evidence.turnId, chatId);
          } catch (error) {
            console.error("run journal annual release failed", error);
          }
          let erased = false;
          try {
            const now = await stat(file);
            erased = journalIno !== 0 && now.ino !== 0 && now.ino !== journalIno;
          } catch {
            erased = true;
          }
          if (!erased) {
            evidence.aborted = true;
            const turn = turnFrom(chatId, evidence, options.now?.() ?? Date.now(), options);
            if (turn) {
              try {
                commitTurn(turn);
              } catch (error) {
                console.error("run journal abort record failed", error);
              }
            }
          }
        }
        await rm(file, { force: true }).catch(() => {});
        await rm(done, { force: true }).catch(() => {});
      } finally {
        releaseLock();
      }
    },
  };
}

/** Drains the journal branch of the teed UI stream. Resolves when the turn is recorded. */
export async function journalRun(
  journal: RunJournal,
  stream: ReadableStream<RunChunk>,
): Promise<void> {
  const reader = stream.getReader();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) await journal.push(value);
    }
    await journal.end();
  } catch (error) {
    await journal.abort().catch(() => {});
    throw error;
  } finally {
    await reader.cancel().catch(() => {});
  }
}

export async function streamIsDone(chatId: string): Promise<boolean> {
  try {
    await readFile(doneFile(chatId));
    return true;
  } catch {
    return false;
  }
}
