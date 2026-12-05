import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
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

  CREATE TABLE IF NOT EXISTS decisions (
    id TEXT NOT NULL,
    type TEXT NOT NULL,
    at INTEGER NOT NULL,
    reference TEXT,
    body TEXT NOT NULL,
    PRIMARY KEY (id, type)
  );
  CREATE UNIQUE INDEX IF NOT EXISTS decisions_reference ON decisions (reference);
`;

let database: DatabaseSync | null = null;

const dataDir = (): string => process.env.DATA_DIR ?? join(process.cwd(), ".data");

/** Opens the store once per process, creating the schema and importing any old journals. */
export function store(): DatabaseSync {
  if (database) return database;

  const dir = dataDir();
  mkdirSync(dir, { recursive: true });
  const opened = new DatabaseSync(join(dir, "clearcompare.db"));
  opened.exec("PRAGMA journal_mode = WAL");
  opened.exec("PRAGMA synchronous = NORMAL");
  opened.exec("PRAGMA busy_timeout = 2000");
  opened.exec(SCHEMA);
  importJournals(opened, dir);

  database = opened;
  return opened;
}

/** Releases the file handle. Checks use it before deleting a throwaway directory. */
export function closeStore(): void {
  if (!database) return;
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

interface LegacyTurn {
  turnId?: string;
  chatId?: string;
  at?: number;
}

interface LegacyDecision {
  id?: string;
  type?: string;
  at?: number;
  reference?: string;
}

function readLines<T>(file: string): T[] {
  if (!existsSync(file)) return [];
  const rows: T[] = [];
  for (const line of readFileSync(file, "utf8").split("\n")) {
    if (!line.trim()) continue;
    try {
      rows.push(JSON.parse(line) as T);
    } catch {
      // A torn trailing line was dropped by the JSONL reader too, so it is not re-raised here.
    }
  }
  return rows;
}

/**
 * Imports the JSONL journals this store replaces, once, into empty tables. The old
 * files are left where they are: this only ever adds history, never deletes it.
 */
function importJournals(db: DatabaseSync, dir: string): void {
  const isEmpty = (table: string): boolean => {
    const row = db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number };
    return Number(row.n) === 0;
  };

  db.exec("BEGIN IMMEDIATE");
  try {
    if (isEmpty("events")) {
      for (const event of readLines<AppEvent>(join(dir, "events.jsonl"))) {
        if (!event?.id || !event.name || typeof event.at !== "number") continue;
        insertEvent(db, event);
      }
    }

    if (isEmpty("turns")) {
      const insert = db.prepare(
        "INSERT OR REPLACE INTO turns (turn_id, chat_id, at, body) VALUES (?, ?, ?, ?)",
      );
      for (const turn of readLines<LegacyTurn>(join(dir, "turns.jsonl"))) {
        if (!turn?.turnId || !turn.chatId || typeof turn.at !== "number") continue;
        insert.run(turn.turnId, turn.chatId, turn.at, JSON.stringify(turn));
      }
    }

    if (isEmpty("decisions")) {
      const insert = db.prepare(
        "INSERT OR REPLACE INTO decisions (id, type, at, reference, body) VALUES (?, ?, ?, ?, ?)",
      );
      for (const record of readLines<LegacyDecision>(join(dir, "decisions.jsonl"))) {
        if (!record?.id || !record.type || typeof record.at !== "number") continue;
        insert.run(record.id, record.type, record.at, record.reference ?? null, JSON.stringify(record));
      }
    }

    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
