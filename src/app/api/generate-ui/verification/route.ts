import { toCents, toZar } from "@/lib/engine/money";
import {
  clientIp,
  createRateLimiter,
  parseGlobalRateLimitPerMinute,
  parseRateLimitPerMinute,
} from "@/lib/rate-limit";
import { guardPostRequest, readJsonWithLimit } from "@/lib/request-guard";
import { ownerMatches, ownerTokenFrom } from "@/lib/chat-owner";
import { isSafeId, readTurn } from "@/lib/runs";

export const runtime = "nodejs";

const limiter = createRateLimiter({
  limit: parseRateLimitPerMinute(process.env.RATE_LIMIT_PER_MINUTE),
});
const globalLimiter = createRateLimiter({
  limit: parseGlobalRateLimitPerMinute(process.env.GLOBAL_RATE_LIMIT_PER_MINUTE),
});

// The SSE finish frame can precede the journal commit. Clients retry a missing
// match briefly. Never disclose a turn by chat ID alone or return its transcript.
export async function POST(request: Request) {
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
  const guard = guardPostRequest(request);
  if (guard) return guard;
  const body = await readJsonWithLimit(request, 1024);
  const input = body.status === "ok" ? body.value : null;
  if (
    !input ||
    typeof input !== "object" ||
    !("chatId" in input) ||
    !("turnId" in input) ||
    !isSafeId(input.chatId) ||
    !isSafeId(input.turnId)
  ) {
    return new Response(null, { status: 400 });
  }
  if (!ownerMatches(input.chatId, ownerTokenFrom(request)))
    return new Response(null, { status: 404 });
  const turn = await readTurn(input.turnId);
  if (!turn || turn.chatId !== input.chatId) return new Response(null, { status: 404 });
  const ok = turn.ok && !turn.aborted && turn.figures > 0;
  return Response.json(
    {
      ok,
      rows: turn.rows.map(
        ({ productId, provider, name, category, monthlyZar, finePrintCatch }) => ({
          productId,
          provider,
          name,
          category,
          monthlyZar,
          finePrintCatch,
          ...(ok && category === "medical"
            ? { yearlyPremium: toZar(toCents(monthlyZar) * 12) }
            : {}),
        }),
      ),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
