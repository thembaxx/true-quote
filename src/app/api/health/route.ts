import { headers } from "next/headers";
import { store } from "@/lib/db";
import { dockerDataVolumeMounted, storeMode } from "@/lib/data-dir";
import { floviaConfigFromEnv } from "@/lib/flovia";
import { hasContactChannel } from "@/lib/contact";
import { INDICATIVE_2026_META, rateCardFreshness } from "@/lib/data/rate-card";
import { liveDatasets, staleCategories } from "@/lib/freshness-guard";
import { gpHandoffSecretConfigured } from "@/lib/annual-proof";
import { clientIp, createRateLimiter, parseGlobalRateLimitPerMinute } from "@/lib/rate-limit";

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
/**
 * The integrity verdict is cached briefly: PRAGMA integrity_check scans the whole store
 * synchronously, so an unauthenticated probe loop must not be able to run it per request.
 * The cache is keyed by the resolved store path, so a repointed DATA_DIR re-probes at once.
 */
let probeCache: { key: string; at: number; ok: boolean } | null = null;
const PROBE_CACHE_MS = 60_000;
const FAILED_PROBE_CACHE_MS = 5_000;

function databaseProbe(): boolean {
  const cacheKey = process.env.DATA_DIR?.trim() || "(default)";
  const now = Date.now();
  if (
    probeCache &&
    probeCache.key === cacheKey &&
    now - probeCache.at < (probeCache.ok ? PROBE_CACHE_MS : FAILED_PROBE_CACHE_MS)
  ) {
    return probeCache.ok;
  }
  let ok: boolean;
  try {
    const db = store();
    const row = db.prepare("PRAGMA integrity_check").get() as
      | { integrity_check?: string }
      | undefined;
    if (row?.integrity_check !== "ok") {
      probeCache = { key: cacheKey, at: now, ok: false };
      return false;
    }
    db.exec("BEGIN IMMEDIATE");
    db.exec("ROLLBACK");
    ok = true;
  } catch {
    ok = false;
  }
  probeCache = { key: cacheKey, at: now, ok };
  return ok;
}

const limiter = createRateLimiter({ limit: 60 });
const globalLimiter = createRateLimiter({
  limit: parseGlobalRateLimitPerMinute(process.env.GLOBAL_RATE_LIMIT_PER_MINUTE),
});

export async function GET(request?: Request): Promise<Response> {
  const decision = limiter.allow(clientIp(request?.headers ?? new Headers()));
  if (!decision.allowed) {
    return Response.json(
      { error: "Too many health checks. Wait a moment, then try again." },
      {
        status: 429,
        headers: { "Retry-After": String(Math.ceil(decision.retryAfterMs / 1000)) },
      },
    );
  }
  const globalDecision = globalLimiter.allow("global");
  if (!globalDecision.allowed) {
    return Response.json(
      { error: "Too many health checks right now. Wait a moment, then try again." },
      {
        status: 429,
        headers: { "Retry-After": String(Math.ceil(globalDecision.retryAfterMs / 1000)) },
      },
    );
  }
  await headers();
  const { mode, persistent } = storeMode();
  const database = databaseProbe();
  const flovia = floviaConfigFromEnv();
  // Cover every live rate-card dataset (medical, insurance, credit and
  // mortgage schedules), not only medical, while keeping the legacy
  // indicative meta row in the verdict.
  const rateCardsFresh =
    rateCardFreshness(INDICATIVE_2026_META).status !== "stale" &&
    staleCategories(liveDatasets()).size === 0;
  const ok = persistent && dockerDataVolumeMounted() && database;
  return Response.json(
    {
      ok,
      store: mode,
      database: database ? "ok" : "unavailable",
      rateCardsFresh,
      modelKeyConfigured:
        Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GEMINI_API_KEY) ||
        flovia.enabled,
      floviaFallbackConfigured: flovia.enabled,
      // Production refuses annual handoffs without this shared secret.
      gpHandoffSecretConfigured: gpHandoffSecretConfigured(),
      // Launch-gate boolean (plan 037): a shape can be healthy and still not
      // launchable until a POPIA rights channel is published at build time.
      contactConfigured: hasContactChannel,
    },
    {
      status: ok ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
