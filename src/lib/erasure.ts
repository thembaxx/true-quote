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
  annualRequests: number;
  files: number;
}

export async function eraseChat(
  chatId: string,
  db: DatabaseSync = store(),
): Promise<ErasureResult> {
  const empty: ErasureResult = {
    chatId,
    turns: 0,
    decisions: 0,
    events: 0,
    annualRequests: 0,
    files: 0,
  };
  if (!isSafeId(chatId)) return empty;

  let turns = 0;
  let decisions = 0;
  let events = 0;
  let annualRequests = 0;
  // Scans run inside the write transaction: collecting the id sets first and deleting after
  // would let a decision or event created in between survive an erasure that already
  // reported the chat gone.
  db.exec("BEGIN IMMEDIATE");
  try {
    const turnIds = (
      db.prepare("SELECT turn_id FROM turns WHERE chat_id = ?").all(chatId) as {
        turn_id: string;
      }[]
    ).map((row) => row.turn_id);
    const turnSet = new Set(turnIds);

    const decisionIds = new Set<string>();
    const references = new Set<string>();
    for (const row of db.prepare("SELECT id, body, reference FROM decisions").all() as {
      id: string;
      body: string;
      reference: string | null;
    }[]) {
      let body: { chatId?: unknown; turnId?: unknown };
      try {
        body = JSON.parse(row.body) as { chatId?: unknown; turnId?: unknown };
      } catch {
        continue;
      }
      if (body.chatId === chatId || (typeof body.turnId === "string" && turnSet.has(body.turnId))) {
        decisionIds.add(row.id);
        if (row.reference) references.add(row.reference);
      }
    }

    const turnEventIds = new Set(turnIds.map((turnId) => `turn:${turnId}`));
    const lockEventIds = new Set([...decisionIds].map((decisionId) => `lock:${decisionId}`));
    const bindEventIds = new Set([...references].map((reference) => `bind:${reference}`));
    const eventIds: string[] = [];
    for (const row of db.prepare("SELECT id, body FROM events").all() as {
      id: string;
      body: string;
    }[]) {
      let body: { turnId?: unknown; chatId?: unknown; decisionId?: unknown };
      try {
        body = JSON.parse(row.body) as { turnId?: unknown; chatId?: unknown; decisionId?: unknown };
      } catch {
        body = {};
      }
      // Turn-linked events match by turn; live-evidence locks/binds/blocked events carry the
      // chat and decision ids on the newer rows, and their lock:/bind: id prefixes still
      // match the older ones. Any of these reaches the event.
      if (
        body.chatId === chatId ||
        (typeof body.decisionId === "string" && decisionIds.has(body.decisionId)) ||
        (typeof body.turnId === "string" && turnSet.has(body.turnId)) ||
        turnEventIds.has(row.id) ||
        lockEventIds.has(row.id) ||
        bindEventIds.has(row.id)
      ) {
        eventIds.push(row.id);
      }
    }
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
    const deleteAnnual = db
      .prepare("DELETE FROM annual_requests WHERE chat_id = ?")
      .run(chatId) as {
      changes?: number | bigint;
    };
    annualRequests = Number(deleteAnnual.changes ?? 0);
    db.prepare("DELETE FROM chat_owners WHERE chat_id = ?").run(chatId);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }

  // Deleted rows otherwise linger in freelist pages and WAL frames, recoverable by anyone
  // with the files. Checkpoint then vacuum rewrites the store without them; best-effort,
  // since a busy store may refuse — secure_delete (db.ts) covers new deletes regardless.
  try {
    db.exec("PRAGMA wal_checkpoint(TRUNCATE)");
    db.exec("VACUUM");
  } catch {
    // The rows are logically gone; forensic cleanup retries on the next erasure.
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

  return { chatId, turns, decisions, events, annualRequests, files };
}
