import { recordEvent } from "@/lib/event-store";
import { gpTelemetryEventId, gpTelemetrySchema } from "@/lib/gp-telemetry";
import { clientIp, createRateLimiter, parseGlobalRateLimitPerMinute } from "@/lib/rate-limit";
import { guardPostRequest, readJsonWithLimit } from "@/lib/request-guard";
import { isSafeId } from "@/lib/runs";

/**
 * Pilot telemetry for the adaptive GP view: the answer plan a finished turn
 * selected, the stages of a GP scenario, and nothing else. Only allowlisted
 * enums, counts and durations are accepted, and the stored event id is derived
 * from the payload, so a replayed send cannot double-count. No prompt text,
 * figure, provider name or household detail can enter the log.
 */
const limiter = createRateLimiter({ limit: 60 });
const globalLimiter = createRateLimiter({
  limit: parseGlobalRateLimitPerMinute(process.env.GLOBAL_RATE_LIMIT_PER_MINUTE),
});

export async function POST(request: Request): Promise<Response> {
  const decision = limiter.allow(clientIp(request.headers));
  if (!decision.allowed) {
    return Response.json(
      { error: "Too many telemetry events from this connection. Wait a moment, then try again." },
      {
        status: 429,
        headers: { "Retry-After": String(Math.ceil(decision.retryAfterMs / 1000)) },
      },
    );
  }
  const globalDecision = globalLimiter.allow("global");
  if (!globalDecision.allowed) {
    return Response.json(
      { error: "Too many telemetry events right now. Wait a moment, then try again." },
      {
        status: 429,
        headers: { "Retry-After": String(Math.ceil(globalDecision.retryAfterMs / 1000)) },
      },
    );
  }
  const guard = guardPostRequest(request);
  if (guard) return guard;
  const read = await readJsonWithLimit(request, 2048);
  if (read.status === "too-large") {
    return Response.json({ error: "That request is too large." }, { status: 413 });
  }
  const parsed = gpTelemetrySchema.safeParse(read.status === "ok" ? read.value : null);
  if (!parsed.success) {
    return Response.json({ error: "Malformed telemetry." }, { status: 400 });
  }
  const payload = parsed.data;
  if (!isSafeId(payload.turnId) || (payload.chatId !== undefined && !isSafeId(payload.chatId))) {
    return Response.json({ error: "Malformed telemetry." }, { status: 400 });
  }
  try {
    await recordEvent({
      id: gpTelemetryEventId(payload),
      name: payload.event === "plan" ? "gp_plan" : "gp_journey",
      at: Date.now(),
      turnId: payload.turnId,
      ...(payload.chatId !== undefined ? { chatId: payload.chatId } : {}),
      ...(payload.event === "plan"
        ? { reason: payload.reason, ...(payload.view !== undefined ? { view: payload.view } : {}) }
        : {
            reason: payload.event,
            requestId: payload.requestId,
            visits: payload.visits,
            revision: payload.revision,
            ...(payload.editMs !== undefined ? { editMs: payload.editMs } : {}),
            ...(payload.runMs !== undefined ? { runMs: payload.runMs } : {}),
          }),
    });
  } catch {
    return Response.json(
      { error: "The event could not be saved right now. Try again later." },
      { status: 503 },
    );
  }
  return Response.json({ ok: true });
}
