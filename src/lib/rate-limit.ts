/**
 * Request guards for the paid model endpoint.
 *
 * Two fixed windows, held in memory: a per-connection limit (one client
 * cannot loop-spend the API key) and a global limit (the total model spend
 * of the instance is capped even if every connection is a fresh identity).
 * Both live in this process, so they reset on restart and count per
 * instance; the shipped deploy shape is a single instance (plan 014), and a
 * multi-instance deployment needs a shared store behind the same interface.
 * The client key comes from forwarding headers, which a proxy sets; behind
 * no proxy a client can spoof them, so this shapes abuse, not identity. The
 * key is the *last* hop a proxy chain appended: a client can forge earlier
 * entries, but not the hop the nearest proxy added when it relayed the
 * request — which is why deployments that accept forwarded headers must sit
 * behind a proxy that sets them. The global cap is the backstop that holds
 * even when the per-connection key is spoofed.
 */
export const DEFAULT_RATE_LIMIT_PER_MINUTE = 20;
export const MAX_RATE_LIMIT_PER_MINUTE = 600;
export const DEFAULT_GLOBAL_RATE_LIMIT_PER_MINUTE = 300;
export const MAX_GLOBAL_RATE_LIMIT_PER_MINUTE = 6000;

const MINUTE_MS = 60_000;

/** An env override within sane bounds, or the default. Never 0: that would shop-lock the desk. */
export function parseRateLimitPerMinute(value: string | undefined): number {
  if (!value) return DEFAULT_RATE_LIMIT_PER_MINUTE;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 1) return DEFAULT_RATE_LIMIT_PER_MINUTE;
  return Math.min(Math.floor(parsed), MAX_RATE_LIMIT_PER_MINUTE);
}

/**
 * An env override for the global (instance-wide) limit, within sane bounds,
 * or the default. Never 0: that would shop-lock the desk.
 */
export function parseGlobalRateLimitPerMinute(value: string | undefined): number {
  if (!value) return DEFAULT_GLOBAL_RATE_LIMIT_PER_MINUTE;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 1) return DEFAULT_GLOBAL_RATE_LIMIT_PER_MINUTE;
  return Math.min(Math.floor(parsed), MAX_GLOBAL_RATE_LIMIT_PER_MINUTE);
}

/**
 * The client key a proxy chain leaves in the forwarding headers: the last
 * (rightmost) hop, appended by the proxy closest to this server. Earlier
 * entries are client-supplied and forgeable; keying on them let a caller
 * rotate identities per request and never meet the per-connection limit.
 */
export function clientIp(headers: Headers): string {
  const hops = headers.get("x-forwarded-for")?.split(",") ?? [];
  for (let index = hops.length - 1; index >= 0; index -= 1) {
    const hop = hops[index]?.trim();
    if (hop) return hop;
  }
  return headers.get("x-real-ip")?.trim() || "unknown";
}

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
}

export interface RateLimiter {
  allow(key: string): RateLimitDecision;
  sweep(): void;
  size(): number;
}

/** Fixed-window limiter. `now` is injectable so the checks control the clock. */
export function createRateLimiter(options: {
  limit: number;
  windowMs?: number;
  now?: () => number;
}): RateLimiter {
  const windowMs = options.windowMs ?? MINUTE_MS;
  const now = options.now ?? Date.now;
  const windows = new Map<string, { windowStart: number; count: number }>();

  const prune = (at: number): void => {
    for (const [key, entry] of windows) {
      if (at - entry.windowStart >= windowMs) windows.delete(key);
    }
  };

  // Pruning is throttled: a full scan on every request makes each allow() O(keys), which
  // an attacker rotating identities turns into quadratic CPU. Expired entries are worthless
  // anyway — allow() re-checks expiry per key — so a scan at most once a second (or when
  // the map is genuinely large) bounds both CPU and growth between sweep()s.
  let lastPruneAt = 0;

  return {
    allow(key: string): RateLimitDecision {
      const at = now();
      if (at - lastPruneAt >= 1_000 || windows.size > 10_000) {
        lastPruneAt = at;
        prune(at);
      }
      let entry = windows.get(key);
      if (!entry || at - entry.windowStart >= windowMs) {
        entry = { windowStart: at, count: 0 };
        windows.set(key, entry);
      }
      if (entry.count < options.limit) {
        entry.count += 1;
        return { allowed: true, remaining: options.limit - entry.count, retryAfterMs: 0 };
      }
      return {
        allowed: false,
        remaining: 0,
        retryAfterMs: entry.windowStart + windowMs - at,
      };
    },
    sweep(): void {
      prune(now());
    },
    size(): number {
      prune(now());
      return windows.size;
    },
  };
}
