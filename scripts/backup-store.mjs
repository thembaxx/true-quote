#!/usr/bin/env node
// Backup and restore for the SQLite trust store (brainstorm improvement 11).
//
// Usage:
//   node scripts/backup-store.mjs backup [--out <dir>]
//   node scripts/backup-store.mjs restore <file> [--yes]
//   node scripts/backup-store.mjs verify <file>
//
// Backup uses SQLite's VACUUM INTO, which writes a consistent, compacted copy
// through SQLite's own engine and is safe while the server has the database
// open (WAL included). Restore verifies the file first, refuses to overwrite
// an existing store unless --yes is passed, and swaps the file atomically.
// Writes never target src/. No dependencies: node:sqlite ships with Node.
import { chmodSync, existsSync, mkdirSync, renameSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";

const ROOT = resolve(new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const args = process.argv.slice(2);
const command = args[0];

function fail(message) {
  console.error(`backup-store: ${message}`);
  process.exit(1);
}

function assertNotInSrc(target) {
  const src = resolve(ROOT, "src");
  const out = resolve(target);
  if (out === src || out.startsWith(src + "\\") || out.startsWith(src + "/")) {
    fail("refusing to write inside src/");
  }
}

function stamp(now = new Date()) {
  return now.toISOString().replace(/[:.]/g, "-");
}

/** Mirrors src/lib/data-dir.ts without importing TypeScript into Node. */
function storeDir() {
  const configured = process.env.DATA_DIR?.trim();
  if (configured) return resolve(configured);
  if (
    process.env.VERCEL ||
    process.env.NETLIFY ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.AWS_EXECUTION_ENV
  ) {
    return join(tmpdir(), "true-quote");
  }
  return join(ROOT, ".data");
}

function integrity(file) {
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const result = db.prepare("PRAGMA integrity_check").get();
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
      .all()
      .map((row) => row.name);
    return { ok: Boolean(result && Object.values(result).includes("ok")), tables };
  } finally {
    db.close();
  }
}

function backup(outArg) {
  const dir = resolve(outArg ?? "backups");
  assertNotInSrc(dir);
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const file = join(dir, `truequote-${stamp()}.db`);
  if (existsSync(file)) fail(`refusing to overwrite existing backup: ${file}`);
  const source = join(storeDir(), "truequote.db");
  if (!existsSync(source)) fail(`no store at ${source}; nothing to back up`);
  const db = new DatabaseSync(source, { readOnly: true });
  try {
    db.exec(`VACUUM INTO '${file.replace(/'/g, "''")}'`);
  } finally {
    db.close();
  }
  try {
    chmodSync(file, 0o600);
  } catch {
    // best effort on platforms without POSIX modes
  }
  const { ok, tables } = integrity(file);
  if (!ok) {
    rmSync(file, { force: true });
    fail("integrity check failed on the new backup; removed it");
  }
  const size = statSync(file).size;
  console.log(`Backup written: ${file} (${size} bytes; tables: ${tables.join(", ") || "(none)"})`);
  return file;
}

function verify(fileArg, quiet = false) {
  if (!fileArg) fail("this command needs a backup file path");
  const file = resolve(fileArg);
  if (!existsSync(file)) fail(`no such file: ${file}`);
  const { ok, tables } = integrity(file);
  if (!quiet) {
    console.log(`${ok ? "OK" : "CORRUPT"}: ${file} tables: ${tables.join(", ") || "(none)"}`);
  }
  return ok;
}

function restore(fileArg, force) {
  if (!fileArg) fail("restore needs a backup file path");
  const file = resolve(fileArg);
  if (!existsSync(file)) fail(`no such file: ${file}`);
  if (!verify(file, true)) fail("backup failed its integrity check; nothing was replaced");
  const targetDir = storeDir();
  mkdirSync(targetDir, { recursive: true, mode: 0o700 });
  const target = join(targetDir, "truequote.db");
  if (existsSync(target) && !force) {
    fail(`${target} exists; stop the server and pass --yes to overwrite it`);
  }
  // VACUUM INTO a temp file beside the target, verify it, then rename over
  // the live path so a partial copy can never become the store. Stop the
  // server first: an open process keeps its own handle to the old file.
  const temp = join(
    targetDir,
    `truequote.restore-${process.pid}-${Math.random().toString(36).slice(2)}.db`,
  );
  const source = new DatabaseSync(file, { readOnly: true });
  try {
    source.exec(`VACUUM INTO '${temp.replace(/'/g, "''")}'`);
  } finally {
    source.close();
  }
  if (!verify(temp, true)) {
    rmSync(temp, { force: true });
    fail("copied database failed integrity check; nothing was replaced");
  }
  try {
    chmodSync(temp, 0o600);
  } catch {
    // best effort
  }
  rmSync(`${target}-wal`, { force: true });
  rmSync(`${target}-shm`, { force: true });
  renameSync(temp, target);
  console.log(`Restored ${target} from ${file}`);
}

if (!command || command === "--help" || command === "-h") {
  console.log(
    "Usage: node scripts/backup-store.mjs backup [--out dir] | restore <file> [--yes] | verify <file>",
  );
  process.exit(0);
}

if (command === "backup") {
  const outIndex = args.indexOf("--out");
  backup(outIndex >= 0 ? args[outIndex + 1] : undefined);
} else if (command === "verify") {
  process.exit(verify(args[1]) ? 0 : 1);
} else if (command === "restore") {
  restore(args[1], args.includes("--yes"));
} else {
  fail(`unknown command: ${command}`);
}
