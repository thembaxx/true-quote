import { compareLive } from "@/lib/live-comparison";
import { guardPostRequest, readJsonWithLimit } from "@/lib/request-guard";
import { clientIp, createRateLimiter, parseGlobalRateLimitPerMinute } from "@/lib/rate-limit";
const limiter = createRateLimiter({ limit: 60 });
const globalLimiter = createRateLimiter({
  limit: parseGlobalRateLimitPerMinute(process.env.GLOBAL_RATE_LIMIT_PER_MINUTE),
});
export async function POST(request: Request) {
  const guard = guardPostRequest(request);
  if (guard) return guard;
  const decision = limiter.allow(clientIp(request.headers));
  if (!decision.allowed) {
    return new Response(null, {
      status: 429,
      headers: { "Retry-After": String(Math.ceil(decision.retryAfterMs / 1000)) },
    });
  }
  const globalDecision = globalLimiter.allow("global");
  if (!globalDecision.allowed) {
    return new Response(null, {
      status: 429,
      headers: { "Retry-After": String(Math.ceil(globalDecision.retryAfterMs / 1000)) },
    });
  }
  const body = await readJsonWithLimit(request, 8192);
  if (body.status !== "ok")
    return new Response(null, { status: body.status === "too-large" ? 413 : 400 });
  return Response.json(compareLive(body.value), {
    headers: { "Cache-Control": "private, no-store" },
  });
}
