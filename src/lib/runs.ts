import { appendFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { applySpecPatch, type Spec } from "@json-render/core";
import { recordEvent } from "@/lib/event-store";
import { readGrounding, verifySpec, type CheckPart, type RateRow } from "@/lib/verify/grounding";

/** Local, append-only journals. A demo has no warehouse, and JSONL files are honest. */
const DATA = process.env.DATA_DIR ?? join(process.cwd(), ".data");
const STREAMS = join(DATA, "streams");
const TURNS_FILE = join(DATA, "turns.jsonl");

/** Ids become file names and URL parameters, so only a conservative alphabet is allowed. */
export function isSafeId(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(value);
}

export function streamFile(chatId: string): string {
  return join(STREAMS, `${chatId}.sse`);
}

function doneFile(chatId: string): string {
  return join(STREAMS, `${chatId}.done`);
}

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
  /** True when the reply was cut short, so its figures are not evidence of anything. */
  aborted?: boolean;
}

/** The chunk shape the journal reads, kept structural so it does not track the SDK types. */
export interface RunChunk {
  type: string;
  messageId?: string;
  finishReason?: string;
  toolCallId?: string;
  toolName?: string;
  output?: unknown;
  data?: unknown;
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
      if (evidence.turnId === null && typeof chunk.messageId === "string" && chunk.messageId !== "") {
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
      const name = typeof chunk.toolCallId === "string" ? evidence.toolNames.get(chunk.toolCallId) : undefined;
      if (name) evidence.parts.push({ type: `tool-${name}`, output: chunk.output });
      return;
    }
    case "error":
      // A cut-short reply is not evidence, even if the cards it managed to emit look fine.
      evidence.aborted = true;
      return;
    case "finish":
      if (chunk.finishReason === "error") evidence.aborted = true;
      return;
  }
}

function turnFrom(chatId: string, evidence: Evidence, at: number): TurnRecord | null {
  if (evidence.turnId === null) return null;
  const report = verifySpec(evidence.spec, evidence.parts);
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
    aborted: evidence.aborted,
  };
}

export async function recordTurn(turn: TurnRecord): Promise<void> {
  await mkdir(DATA, { recursive: true });
  await appendFile(TURNS_FILE, `${JSON.stringify(turn)}\n`, "utf8");
}

export async function readTurns(): Promise<TurnRecord[]> {
  try {
    const raw = await readFile(TURNS_FILE, "utf8");
    return raw
      .split("\n")
      .flatMap((line) => {
        if (!line.trim()) return [];
        try {
          return [JSON.parse(line) as TurnRecord];
        } catch {
          return [];
        }
      });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

export async function readTurn(turnId: string): Promise<TurnRecord | null> {
  const turns = await readTurns();
  for (let index = turns.length - 1; index >= 0; index -= 1) {
    if (turns[index].turnId === turnId) return turns[index];
  }
  return null;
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

/** Opens the replay log for a chat and clears whatever the previous turn left there. */
export async function openRunJournal(chatId: string): Promise<RunJournal> {
  await mkdir(STREAMS, { recursive: true });
  const file = streamFile(chatId);
  await writeFile(file, "", "utf8");
  await rm(doneFile(chatId), { force: true });

  const evidence: Evidence = {
    turnId: null,
    spec: null,
    parts: [],
    toolNames: new Map(),
    aborted: false,
  };
  let queue: Promise<void> = Promise.resolve();

  return {
    chatId,
    push(chunk) {
      apply(chunk, evidence);
      const frame = `data: ${JSON.stringify(chunk)}\n\n`;
      queue = queue.then(() => appendFile(file, frame, "utf8"));
      return queue;
    },
    async end() {
      await queue;
      await appendFile(file, "data: [DONE]\n\n", "utf8");
      await writeFile(doneFile(chatId), "", "utf8");

      const turn = turnFrom(chatId, evidence, Date.now());
      if (!turn) return null;
      await recordTurn(turn);
      await recordEvent({
        id: `turn:${turn.turnId}`,
        name: "turn_end",
        at: turn.at,
        turnId: turn.turnId,
        turnOk: turn.ok,
        figures: turn.figures,
        traced: turn.traced,
        calls: turn.calls,
        errorCount: turn.errorCount,
      });
      return turn;
    },
    async abort() {
      await queue.catch(() => {});
      await rm(file, { force: true }).catch(() => {});
      await rm(doneFile(chatId), { force: true }).catch(() => {});
    },
  };
}

/** Drains the journal branch of the teed UI stream. Resolves when the turn is recorded. */
export async function journalRun(journal: RunJournal, stream: ReadableStream<RunChunk>): Promise<void> {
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
