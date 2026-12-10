import { mkdirSync, readFileSync } from "node:fs";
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
const isServerless = (env: NodeJS.ProcessEnv = process.env): boolean =>
  Boolean(env.VERCEL) ||
  Boolean(env.NETLIFY) ||
  Boolean(env.AWS_LAMBDA_FUNCTION_NAME) ||
  Boolean(env.AWS_EXECUTION_ENV);

export type StoreMode = "configured" | "project" | "temp-fallback";

/**
 * Where the store sits, and whether it survives the process. A configured
 * `DATA_DIR` and the project directory persist across instances only when
 * the host mounts real storage there; the serverless temp fallback does
 * not, which is exactly the failure `/api/health` exists to surface. Pure
 * over its env argument so the checks can classify every deploy shape.
 */
export function storeModeFor(env: NodeJS.ProcessEnv = process.env): {
  mode: StoreMode;
  persistent: boolean;
} {
  if (env.DATA_DIR?.trim()) return { mode: "configured", persistent: true };
  if (isServerless(env)) return { mode: "temp-fallback", persistent: false };
  return { mode: "project", persistent: true };
}

export function storeMode(): { mode: StoreMode; persistent: boolean } {
  return storeModeFor(process.env);
}

/**
 * The shipped Docker image bakes DATA_DIR=/data and expects a mounted
 * volume there. A container started without the volume still opens the
 * store happily — in its ephemeral layer — so env shape alone reports
 * "persistent" for a deployment that loses everything on replacement.
 * Where the platform exposes the mount table, /data counts as persistent
 * only when something is actually mounted on it. Anywhere the mount table
 * cannot be read, this stays silent (true) rather than guessing.
 */
export function dockerDataVolumeMounted(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.DATA_DIR?.trim() !== "/data") return true;
  try {
    const mounts = readFileSync("/proc/mounts", "utf8");
    return mounts.split("\n").some((line) => line.split(" ")[1] === "/data");
  } catch {
    return true;
  }
}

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
  // Owner-only: the store and journals hold redacted-but-sensitive intake data.
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  return dir;
}
