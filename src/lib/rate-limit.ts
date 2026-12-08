/**
 * Per-connection request guard for the paid model endpoint.
 *
 * A fixed window per client key, held in memory: enough to stop one
 * connection from spending the API key in a loop, honest about its limits.
 * The window lives in this process, so it resets on restart and counts per
 * instance; the shipped deploy shape is a single instance (plan 014), and a
 * multi-instance deployment needs a shared store behind the same interface.
 * The client key comes from forwarding headers, which a proxy sets; behind
 * no proxy a client can spoof them, so this shapes abuse, not identity.
 */
export const DEFAULT_RATE_LIMIT_PER_MINUTE = 20;
export const MAX_RATE_LIMIT_PER_MINUTE = 600;

const MINUTE_MS = 60_000;

/** An env override within sane bounds, or the default. Never 0: that would shop-lock the desk. */
export function parseRateLimitPerMinute(value: string | undefined): number {
  if (!value) return DEFAULT_RATE_LIMIT_PER_MINUTE;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 1) return DEFAULT_RATE_LIMIT_PER_MINUTE;
  return Math.min(Math.floor(parsed), MAX_RATE_LIMIT_PER_MINUTE);
}

/** The client key a hand-rolled proxy chain leaves in the forwarding headers. */
export function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (forwarded) return forwarded;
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

  return {
    allow(key: string): RateLimitDecision {
      const at = now();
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
