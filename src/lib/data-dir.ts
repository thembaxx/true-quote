import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/**
 * Where the trust loop keeps its files: the SQLite store and the stream journals.
 *
 * `DATA_DIR` decides when it is set, which is how a deployment points the store at a
 * writable, persistent volume and keeps turns and decisions across instances. Otherwise
 * the project directory is used, except on a serverless host: the function bundle there
 * is read-only, so the first write fails with EROFS and every request that touches the
 * loop answers 500. Those hosts get the OS temp directory instead, which keeps
 * comparisons working. Temp is per instance, so a lock that lands on another instance
 * is refused as an unknown turn rather than checked against nothing.
 */
const isServerless = (): boolean =>
  Boolean(process.env.VERCEL) ||
  Boolean(process.env.NETLIFY) ||
  Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME) ||
  Boolean(process.env.AWS_EXECUTION_ENV);

let warned = false;

export function dataDir(): string {
  const configured = process.env.DATA_DIR?.trim();
  if (configured) return configured;

  if (isServerless()) {
    if (!warned) {
      warned = true;
      console.warn(
        "[true-quote] No DATA_DIR on a serverless host, so the store lives in the temp directory. " +
          "Set DATA_DIR to a writable, persistent path to keep turns and decisions across instances.",
      );
    }
    return join(tmpdir(), "true-quote");
  }

  return join(process.cwd(), ".data");
}

/** Creates the data directory, so a host that mounts it late still gets the store. */
export function ensureDataDir(): string {
  const dir = dataDir();
  mkdirSync(dir, { recursive: true });
  return dir;
}
