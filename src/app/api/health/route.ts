import { headers } from "next/headers";
import { store } from "@/lib/db";
import { dockerDataVolumeMounted, storeMode } from "@/lib/data-dir";
import { floviaConfigFromEnv } from "@/lib/flovia";

/**
 * Deploy truth, probed rather than inferred from env shape alone. A
 * serverless host without `DATA_DIR` keeps comparisons answering from the
 * temp directory, but a turn recorded on one instance cannot be shortlisted
 * on another, so this route answers 503 in that shape instead of letting
 * the misconfiguration surface as refused locks. The shipped Docker image
 * additionally requires an actual volume mount at /data: without one the
 * store opens fine in the container layer and vanishes on replacement.
 *
 * The database probe opens the store, asks SQLite for its integrity verdict
 * and takes a write transaction it immediately rolls back — 200 requires a
 * database that is both intact and writable. It names no directory and
 * reads no figures; `modelKeyConfigured` and `floviaFallbackConfigured` are
 * booleans, never keys. Either model key can answer a comparison, so
 * `modelKeyConfigured` covers the Google key and the Flovia fallback alike.
 *
 * Reading `headers()` keeps the handler at request time: with Cache
 * Components on, a handler that only reads `process.env` could be
 * prerendered at build time and report the build machine's shape forever.
 */
function databaseProbe(): boolean {
  try {
    const db = store();
    const row = db.prepare("PRAGMA integrity_check").get() as
      | { integrity_check?: string }
      | undefined;
    if (row?.integrity_check !== "ok") return false;
    db.exec("BEGIN IMMEDIATE");
    db.exec("ROLLBACK");
    return true;
  } catch {
    return false;
  }
}

export async function GET(): Promise<Response> {
  await headers();
  const { mode, persistent } = storeMode();
  const database = databaseProbe();
  const flovia = floviaConfigFromEnv();
  const ok = persistent && dockerDataVolumeMounted() && database;
  return Response.json(
    {
      ok,
      store: mode,
      database: database ? "ok" : "unavailable",
      modelKeyConfigured: Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY) || flovia.enabled,
      floviaFallbackConfigured: flovia.enabled,
    },
    { status: ok ? 200 : 503 },
  );
}
