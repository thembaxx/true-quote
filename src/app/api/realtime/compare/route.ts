import { compareLive } from "@/lib/live-comparison";
import { guardPostRequest, readJsonWithLimit } from "@/lib/request-guard";
import { clientIp, createRateLimiter } from "@/lib/rate-limit";
const limiter = createRateLimiter({ limit: 60 });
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
  const body = await readJsonWithLimit(request, 8192);
  if (body.status !== "ok")
    return new Response(null, { status: body.status === "too-large" ? 413 : 400 });
  return Response.json(compareLive(body.value), {
    headers: { "Cache-Control": "private, no-store" },
  });
}
