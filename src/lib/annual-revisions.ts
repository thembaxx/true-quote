import { store } from "./db";
import type { GpRequest } from "./annual-handoff";

/** The server-issued revision and transport identity; no household figures. */
export interface AnnualProvenance {
  chatId: string;
  source: string;
  requestId: string;
  revision: number;
  pair: [string, string];
}

/**
 * One atomic claim for the next event of one source turn.
 *
 * annual_requests is created by the store schema in db.ts. It must not sit
 * behind a module-level "created once" flag: tests and tear trials close and
 * reopen the store on a fresh data dir, and a cached flag would skip table
 * creation on the new file.
 */
export function claimAnnualRevision(chatId: string, request: GpRequest): boolean {
  const result = store()
    .prepare(
      `INSERT INTO annual_requests (chat_id, source_turn, request_id, revision, pair_a, pair_b)
       SELECT ?, ?, ?, ?, ?, ?
       -- Revision is lineage depth, not the number of requests using this
       -- source. An original starts at 0; a child is its parent's revision + 1.
       WHERE ? = COALESCE((SELECT revision FROM annual_requests
                           WHERE chat_id = ? AND result_turn = ?), -1) + 1
         AND EXISTS (SELECT 1 FROM turns WHERE turn_id = ? AND chat_id = ?
                     AND (? > 0 OR json_extract(body, '$.annual.source') IS NULL))
         AND NOT EXISTS (SELECT 1 FROM annual_requests WHERE chat_id = ? AND request_id = ?)`,
    )
    .run(
      chatId,
      request.source,
      request.requestId,
      request.revision,
      request.ids[0],
      request.ids[1],
      request.revision,
      chatId,
      request.source,
      request.source,
      chatId,
      request.revision,
      chatId,
      request.requestId,
    );
  return Number(result.changes) === 1;
}

export function releaseAnnualRevision(
  chatId: string,
  request: Pick<GpRequest, "source" | "requestId" | "revision">,
) {
  store()
    .prepare(
      `DELETE FROM annual_requests
       WHERE chat_id = ? AND source_turn = ? AND request_id = ? AND revision = ? AND result_turn IS NULL`,
    )
    .run(chatId, request.source, request.requestId, request.revision);
}

export function bindAnnualTurn(turnId: string, request: AnnualProvenance) {
  const result = store()
    .prepare(
      `UPDATE annual_requests SET result_turn = ?
       WHERE chat_id = ? AND source_turn = ? AND revision = ? AND request_id = ?
         AND pair_a = ? AND pair_b = ? AND result_turn IS NULL`,
    )
    .run(
      turnId,
      request.chatId,
      request.source,
      request.revision,
      request.requestId,
      request.pair[0],
      request.pair[1],
    );
  return Number(result.changes) === 1;
}

export function releaseAnnualTurn(turnId: string, chatId: string) {
  store()
    .prepare("DELETE FROM annual_requests WHERE result_turn = ? AND chat_id = ?")
    .run(turnId, chatId);
}

export function annualProvenance(turnId: string): AnnualProvenance | null {
  const row = store()
    .prepare(
      "SELECT chat_id, source_turn, request_id, revision, pair_a, pair_b FROM annual_requests WHERE result_turn = ?",
    )
    .get(turnId) as
    | {
        chat_id: string;
        source_turn: string;
        request_id: string;
        revision: number;
        pair_a: string;
        pair_b: string;
      }
    | undefined;
  return row
    ? {
        chatId: row.chat_id,
        source: row.source_turn,
        requestId: row.request_id,
        revision: row.revision,
        pair: [row.pair_a, row.pair_b],
      }
    : null;
}
