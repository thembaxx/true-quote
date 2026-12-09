import { rm } from "node:fs/promises";
import type { DatabaseSync } from "node:sqlite";
import { store } from "@/lib/db";
import { doneFile, isSafeId, streamFile } from "@/lib/runs";

/**
 * Operator erasure for one chat, the server half of the rights the Privacy
 * page promises: given the comparison id from the person's tab, remove
 * everything the store holds under it — stream journal files, turn records,
 * the decisions (pending and bound, with their provider details) taken on
 * those turns, and the events counted against them. Counts are returned so
 * the operator script can confirm what was removed; a chat the store has
 * never seen erases as zeros, which is still a complete answer.
 *
 * Linkage: turns carry the chat id; pending decisions carry it too, and a
 * bound row shares its pending row's decision id; events carry the turn id
 * in their body. Live-evidence decisions (no turn) still carry the chat id
 * on their pending row, so they are reached the same way.
 */
export interface ErasureResult {
  chatId: string;
  turns: number;
  decisions: number;
  events: number;
  files: number;
}

export async function eraseChat(
  chatId: string,
  db: DatabaseSync = store(),
): Promise<ErasureResult> {
  const empty: ErasureResult = { chatId, turns: 0, decisions: 0, events: 0, files: 0 };
  if (!isSafeId(chatId)) return empty;

  const turnIds = (
    db.prepare("SELECT turn_id FROM turns WHERE chat_id = ?").all(chatId) as {
      turn_id: string;
    }[]
  ).map((row) => row.turn_id);
  const turnSet = new Set(turnIds);

  const decisionIds = new Set<string>();
  for (const row of db.prepare("SELECT id, body FROM decisions").all() as {
    id: string;
    body: string;
  }[]) {
    let body: { chatId?: unknown; turnId?: unknown };
    try {
      body = JSON.parse(row.body) as { chatId?: unknown; turnId?: unknown };
    } catch {
      continue;
    }
    if (body.chatId === chatId || (typeof body.turnId === "string" && turnSet.has(body.turnId))) {
      decisionIds.add(row.id);
    }
  }

  const eventIds: string[] = [];
  for (const row of db.prepare("SELECT id, body FROM events").all() as {
    id: string;
    body: string;
  }[]) {
    let turnId: unknown;
    try {
      turnId = (JSON.parse(row.body) as { turnId?: unknown }).turnId;
    } catch {
      turnId = undefined;
    }
    if (
      (typeof turnId === "string" && turnSet.has(turnId)) ||
      turnIds.some((turnId) => row.id.startsWith(`turn:${turnId}`))
    ) {
      eventIds.push(row.id);
    }
  }

  let turns = 0;
  let decisions = 0;
  let events = 0;
  db.exec("BEGIN IMMEDIATE");
  try {
    const deleteTurns = db.prepare("DELETE FROM turns WHERE chat_id = ?").run(chatId) as {
      changes?: number | bigint;
    };
    turns = Number(deleteTurns.changes ?? 0);
    const deleteDecision = db.prepare("DELETE FROM decisions WHERE id = ?");
    for (const id of decisionIds) {
      const result = deleteDecision.run(id) as { changes?: number | bigint };
      decisions += Number(result.changes ?? 0);
    }
    const deleteEvent = db.prepare("DELETE FROM events WHERE id = ?");
    for (const id of eventIds) {
      const result = deleteEvent.run(id) as { changes?: number | bigint };
      events += Number(result.changes ?? 0);
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }

  let files = 0;
  for (const path of [streamFile(chatId), doneFile(chatId)]) {
    try {
      await rm(path, { force: false });
      files += 1;
    } catch {
      // Already gone (or never written): erasure counts what it removed.
    }
  }

  return { chatId, turns, decisions, events, files };
}
