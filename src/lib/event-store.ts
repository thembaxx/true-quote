import { insertEvent, store } from "@/lib/db";
import type { AppEvent } from "@/lib/events";

/**
 * The local audit trail. One SQLite table keyed by event id, so a replayed page load
 * cannot double-count a turn and the signals stay a function of the log alone.
 */

export async function recordEvent(event: AppEvent): Promise<void> {
  insertEvent(store(), event);
}

export async function readEvents(): Promise<AppEvent[]> {
  const rows = store().prepare("SELECT body FROM events ORDER BY at, rowid").all() as {
    body: string;
  }[];
  return rows.map((row) => JSON.parse(row.body) as AppEvent);
}

/** Empties the log. `npm run signals -- --reset` is the only caller. */
export async function clearEvents(): Promise<void> {
  store().exec("DELETE FROM events");
}
