import { chmodSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { ensureDataDir } from "@/lib/data-dir";
import type { AppEvent } from "@/lib/events";

/**
 * One SQLite file for the trust loop.
 *
 * A turn, the decision it supports and the event that records the decision belong
 * together: two separate JSONL appends can leave the audit trail claiming a bind the
 * decision log never stored, or two taps racing each other into two references for one
 * quote. A transaction commits both rows or neither, and an id index makes the lookup
 * O(1) instead of a scan of the whole log.
 *
 * `node:sqlite` ships with Node, so this is a builtin rather than a dependency.
 */

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS speech_usage (month TEXT PRIMARY KEY, used INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS model_spend (scope TEXT PRIMARY KEY, used INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS partner_rooms (host TEXT PRIMARY KEY, guest TEXT UNIQUE NOT NULL, expires INTEGER NOT NULL, offers TEXT NOT NULL, owner TEXT NOT NULL, partner TEXT NOT NULL, revision INTEGER DEFAULT 0);
  CREATE INDEX IF NOT EXISTS partner_expiry ON partner_rooms(expires);
  CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    at INTEGER NOT NULL,
    body TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS events_at ON events (at);

  CREATE TABLE IF NOT EXISTS turns (
    turn_id TEXT PRIMARY KEY,
    chat_id TEXT NOT NULL,
    at INTEGER NOT NULL,
    body TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS turns_chat_id ON turns (chat_id);

  CREATE TABLE IF NOT EXISTS decisions (
    id TEXT NOT NULL,
    type TEXT NOT NULL,
    at INTEGER NOT NULL,
    reference TEXT,
    body TEXT NOT NULL,
    PRIMARY KEY (id, type)
  );
  CREATE UNIQUE INDEX IF NOT EXISTS decisions_reference ON decisions (reference);

  CREATE TABLE IF NOT EXISTS annual_requests (
    chat_id TEXT NOT NULL,
    source_turn TEXT NOT NULL,
    request_id TEXT NOT NULL,
    revision INTEGER NOT NULL,
    pair_a TEXT NOT NULL,
    pair_b TEXT NOT NULL,
    result_turn TEXT,
    at INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (chat_id, source_turn, revision),
    UNIQUE (chat_id, request_id)
  );

  CREATE TABLE IF NOT EXISTS chat_owners (
    chat_id TEXT PRIMARY KEY,
    owner TEXT NOT NULL,
    at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS chat_owners_at ON chat_owners (at);
`;

/**
 * Migrations for stores created before a column existed. `CREATE TABLE IF NOT
 * EXISTS` leaves an existing table's shape untouched, so additive columns are
 * applied here without losing rows (existing annual requests get at = 0 and
 * age out on the next retention sweep).
 */
function migrate(opened: DatabaseSync): void {
  const columns = opened.prepare("PRAGMA table_info(annual_requests)").all() as {
    name?: string;
  }[];
  if (!columns.some((column) => column.name === "at")) {
    opened.exec("ALTER TABLE annual_requests ADD COLUMN at INTEGER NOT NULL DEFAULT 0");
  }
}

let database: DatabaseSync | null = null;
let shutdownHookInstalled = false;

function installShutdownCheckpoint(): void {
  if (shutdownHookInstalled || typeof process === "undefined") return;
  shutdownHookInstalled = true;
  const checkpoint = () => {
    if (!database) return;
    try {
      database.exec("PRAGMA wal_checkpoint(PASSIVE)");
    } catch {
      // Best-effort flush during shutdown; SQLite WAL recovers cleanly on restart.
    }
  };
  process.once("SIGTERM", checkpoint);
  process.once("SIGINT", checkpoint);
}

/** Opens the store once per process, creating the schema if needed. */
export function store(): DatabaseSync {
  if (database) return database;

  const dir = ensureDataDir();
  const dbFile = join(dir, "truequote.db");
  const opened = new DatabaseSync(dbFile);
  try {
    // Cover first-open contention too, including WAL setup and schema creation.
    opened.exec("PRAGMA busy_timeout = 2000");
    opened.exec("PRAGMA journal_mode = WAL");
    opened.exec("PRAGMA synchronous = NORMAL");
    // Erased content is zeroed in place rather than left recoverable in freelist pages.
    opened.exec("PRAGMA secure_delete = ON");
    opened.exec(SCHEMA);
    migrate(opened);
  } catch (error) {
    opened.close();
    throw error;
  }
  try {
    chmodSync(dbFile, 0o600);
  } catch {
    // Best-effort (some platforms refuse): the directory mode is the primary guard.
  }

  database = opened;
  installShutdownCheckpoint();
  return opened;
}

/** Releases the file handle. Checks use it before deleting a throwaway directory. */
export function closeStore(): void {
  if (!database) return;
  try {
    database.exec("PRAGMA wal_checkpoint(TRUNCATE)");
  } catch {
    // Closing a read-only or busy store must not fail teardown.
  }
  database.close();
  database = null;
}

/** Upserts one event. Shared so a commitment and its event commit in one transaction. */
export function insertEvent(db: DatabaseSync, event: AppEvent): void {
  db.prepare("INSERT OR REPLACE INTO events (id, name, at, body) VALUES (?, ?, ?, ?)").run(
    event.id,
    event.name,
    event.at,
    JSON.stringify(event),
  );
}
