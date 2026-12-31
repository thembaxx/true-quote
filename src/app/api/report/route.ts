import { z } from "zod";
import { recordEvent } from "@/lib/event-store";
import { clientIp, createRateLimiter, parseGlobalRateLimitPerMinute } from "@/lib/rate-limit";
import { guardPostRequest, readJsonWithLimit } from "@/lib/request-guard";
import { isSafeId } from "@/lib/runs";

/**
 * Reader feedback on a verified figure: a turn-scoped report that carries no
 * prompt text, value, contact detail or free text. Only allowlisted keys are
 * accepted, so the stored event can feed the ops audit without becoming a new
 * store of personal information.
 */
const limiter = createRateLimiter({ limit: 30 });
const globalLimiter = createRateLimiter({
  limit: parseGlobalRateLimitPerMinute(process.env.GLOBAL_RATE_LIMIT_PER_MINUTE),
});

const reportSchema = z.object({
  chatId: z.string().max(64).optional(),
  turnId: z.string().max(200),
  productId: z.string().min(1).max(80),
  field: z
    .string()
    .min(1)
    .max(60)
    .regex(/^[A-Za-z0-9._-]+$/)
    .optional(),
  reason: z.enum(["amount", "catch", "source", "other"]),
});

const SAFE_PRODUCT = /^[A-Za-z0-9._-]{1,80}$/;

export async function POST(request: Request): Promise<Response> {
  const decision = limiter.allow(clientIp(request.headers));
  if (!decision.allowed) {
    return Response.json(
      { error: "Too many reports from this connection. Wait a moment, then try again." },
      {
        status: 429,
        headers: { "Retry-After": String(Math.ceil(decision.retryAfterMs / 1000)) },
      },
    );
  }
  const globalDecision = globalLimiter.allow("global");
  if (!globalDecision.allowed) {
    return Response.json(
      { error: "Too many reports right now. Wait a moment, then try again." },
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
  const parsed = reportSchema.safeParse(read.status === "ok" ? read.value : null);
  if (!parsed.success) {
    return Response.json({ error: "Malformed report." }, { status: 400 });
  }
  const { chatId, turnId, productId, field = "monthlyZar", reason } = parsed.data;
  if (!isSafeId(turnId) || !SAFE_PRODUCT.test(productId) || (chatId && !isSafeId(chatId))) {
    return Response.json({ error: "Malformed report." }, { status: 400 });
  }
  try {
    await recordEvent({
      id: `report:${turnId}:${productId}:${field}`,
      name: "report_figure",
      at: Date.now(),
      turnId,
      ...(chatId ? { chatId } : {}),
      productId,
      field,
      reason,
    });
  } catch {
    return Response.json(
      { error: "The report could not be saved right now. Try again later." },
      { status: 503 },
    );
  }
  return Response.json({ ok: true });
}
