import { headers } from "next/headers";
import { storeMode } from "@/lib/data-dir";

/**
 * Deploy truth, not app truth. A serverless host without `DATA_DIR` keeps
 * comparisons answering from the temp directory, but a turn recorded on one
 * instance cannot be shortlisted on another, so this route answers 503 in that
 * shape instead of letting the misconfiguration surface as refused locks.
 * It names no directory and reads no figures.
 *
 * Reading `headers()` keeps the handler at request time: with Cache
 * Components on, a handler that only reads `process.env` could be
 * prerendered at build time and report the build machine's shape forever.
 */
export async function GET(): Promise<Response> {
  await headers();
  const { mode, persistent } = storeMode();
  return Response.json({ ok: persistent, store: mode }, { status: persistent ? 200 : 503 });
}
