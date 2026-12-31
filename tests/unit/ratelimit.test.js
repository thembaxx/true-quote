// The guardrails on the paid endpoint: the per-connection limiter and the
// model retirement path, asserted on the live modules with a fake clock.
// Run with `pnpm check:ratelimit`. No model, no network, no build.
import { describe, it } from "vitest";

import assert from "node:assert/strict";

import {
  DEFAULT_GLOBAL_RATE_LIMIT_PER_MINUTE,
  DEFAULT_RATE_LIMIT_PER_MINUTE,
  MAX_GLOBAL_RATE_LIMIT_PER_MINUTE,
  MAX_RATE_LIMIT_PER_MINUTE,
  clientIp,
  createRateLimiter,
  parseGlobalRateLimitPerMinute,
  parseRateLimitPerMinute,
  parseTrustedProxyHops,
} from "@/lib/rate-limit";
import {
  createModelSelector,
  isModelUnavailableError,
  modelIdsFromEnv,
  routingOptions,
} from "@/lib/model-fallback";

class NoSuchModelError extends Error {
  constructor(message) {
    super(message);
    this.name = "NoSuchModelError";
  }
}

const CASES = [
  [
    "only the tested Flash Lite version uses the routing settings",
    () => {
      assert.deepEqual(routingOptions("gemini-3.5-flash-lite"), {
        temperature: 0,
        providerOptions: { google: { thinkingConfig: { thinkingLevel: "medium" } } },
      });
      assert.deepEqual(routingOptions("gemini-3.5-flash-lite", "explanation"), {
        temperature: 0,
        providerOptions: { google: { thinkingConfig: { thinkingLevel: "low" } } },
      });
      for (const stage of ["gemini-3.5-flash", "flovia", "custom-a"])
        assert.deepEqual(routingOptions(stage), {});
    },
  ],
  [
    "the limiter allows up to the limit, then blocks with a retry delay",
    () => {
      let now = 1_000_000;
      const limiter = createRateLimiter({ limit: 3, windowMs: 60_000, now: () => now });
      assert.deepEqual(limiter.allow("a"), { allowed: true, remaining: 2, retryAfterMs: 0 });
      assert.deepEqual(limiter.allow("a"), { allowed: true, remaining: 1, retryAfterMs: 0 });
      assert.deepEqual(limiter.allow("a"), { allowed: true, remaining: 0, retryAfterMs: 0 });
      const blocked = limiter.allow("a");
      assert.equal(blocked.allowed, false);
      assert.equal(blocked.remaining, 0);
      assert.equal(blocked.retryAfterMs, 60_000);
      now += 30_000;
      assert.equal(limiter.allow("a").retryAfterMs, 30_000);
    },
  ],
  [
    "the window resets after it lapses",
    () => {
      let now = 0;
      const limiter = createRateLimiter({ limit: 1, windowMs: 60_000, now: () => now });
      assert.equal(limiter.allow("a").allowed, true);
      assert.equal(limiter.allow("a").allowed, false);
      now += 60_000;
      assert.equal(limiter.allow("a").allowed, true);
    },
  ],
  [
    "keys are limited independently",
    () => {
      const limiter = createRateLimiter({ limit: 1, windowMs: 60_000, now: () => 0 });
      assert.equal(limiter.allow("a").allowed, true);
      assert.equal(limiter.allow("b").allowed, true);
      assert.equal(limiter.allow("a").allowed, false);
      assert.equal(limiter.allow("b").allowed, false);
    },
  ],
  [
    "sweep prunes expired windows so the map cannot grow without bound",
    () => {
      let now = 0;
      const limiter = createRateLimiter({ limit: 1, windowMs: 1000, now: () => now });
      limiter.allow("a");
      limiter.allow("b");
      assert.equal(limiter.size(), 2);
      now += 1000;
      limiter.sweep();
      assert.equal(limiter.size(), 0);
    },
  ],
  [
    "the env limit parses within bounds and never lands on zero",
    () => {
      assert.equal(parseRateLimitPerMinute(undefined), DEFAULT_RATE_LIMIT_PER_MINUTE);
      assert.equal(parseRateLimitPerMinute(""), DEFAULT_RATE_LIMIT_PER_MINUTE);
      assert.equal(parseRateLimitPerMinute("10"), 10);
      assert.equal(parseRateLimitPerMinute("10.9"), 10);
      assert.equal(parseRateLimitPerMinute("0"), DEFAULT_RATE_LIMIT_PER_MINUTE);
      assert.equal(parseRateLimitPerMinute("-5"), DEFAULT_RATE_LIMIT_PER_MINUTE);
      assert.equal(parseRateLimitPerMinute("many"), DEFAULT_RATE_LIMIT_PER_MINUTE);
      assert.equal(parseRateLimitPerMinute("99999"), MAX_RATE_LIMIT_PER_MINUTE);
    },
  ],
  [
    "the client key is the last forwarded address, then x-real-ip, then unknown",
    () => {
      const headers = (pairs) => new Headers(pairs);
      // The rightmost hop is the one the nearest proxy appended; earlier
      // entries are client-supplied and must not be keyed on.
      assert.equal(clientIp(headers({ "x-forwarded-for": "1.2.3.4, 5.6.7.8" })), "5.6.7.8");
      assert.equal(clientIp(headers({ "x-forwarded-for": "  9.9.9.9 " })), "9.9.9.9");
      assert.equal(clientIp(headers({ "x-forwarded-for": "1.2.3.4, " })), "1.2.3.4");
      assert.equal(clientIp(headers({ "x-real-ip": "8.8.8.8" })), "8.8.8.8");
      assert.equal(clientIp(headers({})), "unknown");
    },
  ],
  [
    "the trusted proxy hop count selects the Nth hop from the right and zero ignores headers",
    () => {
      const headers = (pairs) => new Headers(pairs);
      const forged = headers({
        "x-forwarded-for": "1.2.3.4, 5.6.7.8, 9.9.9.9",
        "x-real-ip": "8.8.8.8",
      });
      assert.equal(clientIp(forged, 1), "9.9.9.9");
      assert.equal(clientIp(forged, 2), "5.6.7.8");
      assert.equal(clientIp(forged, 3), "1.2.3.4");
      // Fewer hops than trusted proxies falls back to the leftmost available.
      assert.equal(clientIp(forged, 8), "1.2.3.4");
      // Zero trusted hops ignores every forwarding header, even x-real-ip.
      assert.equal(clientIp(forged, 0), "unknown");
      assert.equal(clientIp(headers({ "x-real-ip": "8.8.8.8" }), 0), "unknown");
      assert.equal(parseTrustedProxyHops(undefined), 1);
      assert.equal(parseTrustedProxyHops(""), 1);
      assert.equal(parseTrustedProxyHops("0"), 0);
      assert.equal(parseTrustedProxyHops("2"), 2);
      assert.equal(parseTrustedProxyHops("2.9"), 2);
      assert.equal(parseTrustedProxyHops("99"), 8);
      assert.equal(parseTrustedProxyHops("-1"), 1);
      assert.equal(parseTrustedProxyHops("many"), 1);
    },
  ],
  [
    "allow() prunes expired windows on the request path, without sweep",
    () => {
      let now = 0;
      const limiter = createRateLimiter({ limit: 1, windowMs: 1000, now: () => now });
      limiter.allow("rotating-1");
      limiter.allow("rotating-2");
      assert.equal(limiter.size(), 2);
      now += 1000;
      // The next request from any key prunes the expired windows itself.
      assert.equal(limiter.allow("rotating-3").allowed, true);
      assert.equal(limiter.size(), 1);
    },
  ],
  [
    "the global env limit parses within bounds and never lands on zero",
    () => {
      assert.equal(parseGlobalRateLimitPerMinute(undefined), DEFAULT_GLOBAL_RATE_LIMIT_PER_MINUTE);
      assert.equal(parseGlobalRateLimitPerMinute("10"), 10);
      assert.equal(parseGlobalRateLimitPerMinute("0"), DEFAULT_GLOBAL_RATE_LIMIT_PER_MINUTE);
      assert.equal(parseGlobalRateLimitPerMinute("-5"), DEFAULT_GLOBAL_RATE_LIMIT_PER_MINUTE);
      assert.equal(parseGlobalRateLimitPerMinute("many"), DEFAULT_GLOBAL_RATE_LIMIT_PER_MINUTE);
      assert.equal(parseGlobalRateLimitPerMinute("99999"), MAX_GLOBAL_RATE_LIMIT_PER_MINUTE);
    },
  ],
  [
    "only model-unavailable failures retire a model",
    () => {
      assert.equal(isModelUnavailableError(new NoSuchModelError("nope")), true);
      assert.equal(
        isModelUnavailableError(
          new Error("models/gemini-3.5-flash-lite is not found for API version v1beta"),
        ),
        true,
      );
      assert.equal(
        isModelUnavailableError({ statusCode: 404, message: "model gemini-x does not exist" }),
        true,
      );
      assert.equal(isModelUnavailableError("The model is no longer available"), true);
      assert.equal(isModelUnavailableError(new Error("fetch failed: network")), false);
      assert.equal(
        isModelUnavailableError(Object.assign(new Error("quota exceeded"), { statusCode: 429 })),
        false,
      );
      assert.equal(
        isModelUnavailableError(Object.assign(new Error("API key not valid"), { statusCode: 400 })),
        false,
      );
      assert.equal(isModelUnavailableError(null), false);
      assert.equal(isModelUnavailableError(undefined), false);
    },
  ],
  [
    "the selector serves the primary until a model error retires it for good",
    () => {
      const selector = createModelSelector("primary-model", "fallback-model");
      assert.equal(selector.current(), "primary-model");
      assert.equal(selector.noteError(new Error("network down")), false);
      assert.equal(selector.current(), "primary-model");
      assert.equal(selector.noteError(new NoSuchModelError("gone")), true);
      assert.equal(selector.current(), "fallback-model");
      assert.equal(selector.noteError(new NoSuchModelError("gone")), false);
      assert.equal(selector.current(), "fallback-model");
      // Identical primary and fallback can never retire into themselves.
      const stuck = createModelSelector("same-model", "same-model");
      assert.equal(stuck.noteError(new NoSuchModelError("gone")), false);
      assert.equal(stuck.current(), "same-model");
    },
  ],
  [
    "model ids come from the env with a stable sibling as the fallback default",
    () => {
      assert.deepEqual(modelIdsFromEnv({}), {
        primary: "gemini-3.5-flash-lite",
        fallback: "gemini-3.5-flash",
      });
      assert.deepEqual(
        modelIdsFromEnv({ GEMINI_MODEL: "  custom-a ", GEMINI_FALLBACK_MODEL: "custom-b" }),
        { primary: "custom-a", fallback: "custom-b" },
      );
      assert.deepEqual(modelIdsFromEnv({ GEMINI_MODEL: "   " }), {
        primary: "gemini-3.5-flash-lite",
        fallback: "gemini-3.5-flash",
      });
    },
  ],
];

describe("rate limit guardrails", () => {
  for (const [name, fn] of CASES) {
    it(name, fn);
  }
});
