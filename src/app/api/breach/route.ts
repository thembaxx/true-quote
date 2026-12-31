import "@/lib/zod-jitless";
import { z } from "zod";
import { checkEmailBreaches, checkPasswordExposure, normalizeEmailInput } from "@/lib/breach-check";
import { clientIp, createRateLimiter, parseGlobalRateLimitPerMinute } from "@/lib/rate-limit";
import { guardPostRequest, readJsonWithLimit } from "@/lib/request-guard";

/**
 * Breach lookup. POST only: the identifier belongs in the body, not a URL that
 * ends up in access logs. Two shapes, one route:
 *
 * - `{ email }`: XposedOrNot, falling back to LeakCheck Public when the primary
 *   is rate-limited or down.
 * - `{ passwordHash }`: the caller's own SHA-1 (computed in the browser), of
 *   which this route forwards only the 5-character prefix to HIBP. The hash
 *   never leaves this process beyond that prefix.
 *
 * Our own limiter is deliberately tighter than either provider's: the app
 * sits behind one server IP, so without it a handful of visitors could burn
 * the whole shared daily window. 20 lookups a minute per connection leaves
 * room for a person checking a few addresses and none for a scraper.
 */
const limiter = createRateLimiter({ limit: 20 });
const globalLimiter = createRateLimiter({
  limit: parseGlobalRateLimitPerMinute(process.env.GLOBAL_RATE_LIMIT_PER_MINUTE),
});

const breachRequestSchema = z.union([
  z.object({ email: z.string().min(3).max(254) }),
  z.object({ passwordHash: z.string().regex(/^[0-9A-Fa-f]{40}$/) }),
]);

export async function POST(request: Request): Promise<Response> {
  const guard = guardPostRequest(request);
  if (guard) return guard;

  const decision = limiter.allow(clientIp(request.headers));
  if (!decision.allowed) {
    return Response.json(
      { error: "Too many breach lookups from this connection. Wait a moment, then try again." },
      {
        status: 429,
        headers: { "Retry-After": String(Math.ceil(decision.retryAfterMs / 1000)) },
      },
    );
  }
  const globalDecision = globalLimiter.allow("global");
  if (!globalDecision.allowed) {
    return Response.json(
      { error: "Too many breach lookups right now. Wait a moment, then try again." },
      {
        status: 429,
        headers: { "Retry-After": String(Math.ceil(globalDecision.retryAfterMs / 1000)) },
      },
    );
  }

  const read = await readJsonWithLimit(request, 2048);
  if (read.status === "too-large") {
    return Response.json({ error: "That request is too large." }, { status: 413 });
  }
  const parsed = breachRequestSchema.safeParse(read.status === "ok" ? read.value : null);
  if (!parsed.success) {
    return Response.json(
      { error: "Send either an email address or a password hash to check." },
      { status: 400 },
    );
  }

  if ("passwordHash" in parsed.data) {
    const result = await checkPasswordExposure(parsed.data.passwordHash.toUpperCase());
    return Response.json(
      { kind: "password", result },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const email = normalizeEmailInput(parsed.data.email);
  if (!email) {
    return Response.json(
      { error: "That does not look like an email address. Check it and try again." },
      { status: 400 },
    );
  }

  const report = await checkEmailBreaches(email);
  return Response.json({ kind: "email", ...report }, { headers: { "Cache-Control": "no-store" } });
}
