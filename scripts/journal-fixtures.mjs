// Journal ratchet drafts (plan 037 Stream B.2): rebuilds fixture DRAFTS
// from DB rows for failed or aborted turns since 2026-12-09, so a human
// can convert each draft into a grounding fixture. Humans convert; this
// script only lists.
//
// Source of truth is the store, read the way scripts/signals.mjs and
// scripts/ops-audit.mjs read it: dataDir() from src/lib/data-dir.ts, the
// node:sqlite store from src/lib/db.ts, and readTurnsFrom() from
// src/lib/runs.ts over DB rows. Disk replay (.sse stream files and legacy
// JSONL) is not used: fixtures must rebuild from DB rows.
//
// Verified TurnRecord shape (src/lib/runs.ts): turnId, chatId, at, ok,
// figures, traced, calls, errorCount, rows (RateRow[]), aborted?. There is
// no user prompt text field on a stored turn, and this script emits none:
// drafts carry turnId, timestamp, ok/aborted, counts (figures, rows), and
// category/productId identifiers already present on stored rows, never row
// text (no finePrintCatch, no names) and never any prompt-like field. If a
// future TurnRecord gains a text field, this whitelist still only emits
// the fields above.
//
// Usage:
//   node scripts/journal-fixtures.mjs [--out <path>] [--since 2026-12-09]
//
// Exit codes: 0 drafts emitted (possibly zero); 2 usage, bad --since, or
// no journal/DB found at the resolved data directory.

import "./lib/alias-hooks.mjs";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const { dataDir } = await import("../src/lib/data-dir.ts");
const { store } = await import("../src/lib/db.ts");
const { readTurnsFrom } = await import("../src/lib/runs.ts");

export const DEFAULT_SINCE = "2026-12-09";

const USAGE = "usage: node scripts/journal-fixtures.mjs [--out <path>] [--since YYYY-MM-DD]";

function parseArgs(argv) {
  const args = { out: null, since: DEFAULT_SINCE, errors: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--out" || arg === "--since") {
      const value = argv[i + 1];
      if (value === undefined || value.startsWith("--")) {
        args.errors.push(`${arg} needs a value`);
      } else {
        i += 1;
        if (arg === "--out") args.out = value;
        else args.since = value;
      }
    } else if (arg.startsWith("--out=")) {
      args.out = arg.slice("--out=".length);
    } else if (arg.startsWith("--since=")) {
      args.since = arg.slice("--since=".length);
    } else {
      args.errors.push(`unknown argument: ${arg}`);
    }
  }
  return args;
}

export function parseSince(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const ms = Date.parse(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(ms)) return null;
  // Reject impossible dates that Date.parse would roll over.
  if (new Date(ms).toISOString().slice(0, 10) !== value) return null;
  return ms;
}

export function draftForTurn(turn) {
  const rows = Array.isArray(turn.rows) ? turn.rows : [];
  const categories = [
    ...new Set(
      rows
        .map((row) => (row && typeof row.category === "string" ? row.category : null))
        .filter((value) => value !== null),
    ),
  ];
  const productIds = [
    ...new Set(
      rows
        .map((row) => (row && typeof row.productId === "string" ? row.productId : null))
        .filter((value) => value !== null),
    ),
  ];
  return {
    turnId: turn.turnId,
    at: new Date(turn.at).toISOString(),
    ok: turn.ok === true,
    aborted: turn.aborted === true,
    figures: typeof turn.figures === "number" ? turn.figures : 0,
    rows: rows.length,
    traced: typeof turn.traced === "number" ? turn.traced : 0,
    calls: typeof turn.calls === "number" ? turn.calls : 0,
    errorCount: typeof turn.errorCount === "number" ? turn.errorCount : 0,
    categories,
    productIds,
  };
}

export async function run(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  if (args.errors.length > 0) {
    console.log(USAGE);
    for (const error of args.errors) console.log(`error: ${error}`);
    return { code: 2, total: 0 };
  }
  const sinceMs = parseSince(args.since);
  if (sinceMs === null) {
    console.log(USAGE);
    console.log(`error: --since must be a real YYYY-MM-DD date (got ${args.since})`);
    return { code: 2, total: 0 };
  }

  const dir = dataDir();
  const dbPath = join(dir, "truequote.db");
  if (!existsSync(dbPath)) {
    console.log(
      `no journal/DB found: no store at ${dbPath}; run against the operator host with DATA_DIR set where the store lives`,
    );
    return { code: 2, total: 0 };
  }

  const turns = readTurnsFrom(store());
  const drafts = turns
    .filter(
      (turn) =>
        typeof turn.at === "number" &&
        turn.at >= sinceMs &&
        (turn.ok === false || turn.aborted === true),
    )
    .map(draftForTurn);

  const output = {
    note: "DRAFT - human converts to grounding fixture; contains no user text beyond stored rows",
    rebuildNote:
      "Rebuilt from DB rows via readTurnsFrom(store()); disk replay (.sse streams, legacy JSONL) not used. Stored TurnRecord carries no user prompt text field; drafts emit whitelisted counts and ids only, never row text or prompt text.",
    store: dbPath,
    since: args.since,
    totalTurns: turns.length,
    draftCount: drafts.length,
    drafts,
  };
  const json = `${JSON.stringify(output, null, 2)}\n`;

  if (args.out !== null) {
    mkdirSync(dirname(resolve(args.out)), { recursive: true });
    writeFileSync(args.out, json, "utf8");
    console.log(
      `wrote ${drafts.length} fixture drafts (of ${turns.length} turns since ${args.since}) to ${args.out}`,
    );
  } else {
    process.stdout.write(json);
  }
  return { code: 0, total: drafts.length };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { code } = await run();
  process.exit(code);
}
