import { z } from "zod";
import { confirmDecision, liveInputSchema, proposeDecision, quoteSchema } from "@/lib/decisions";
import { clientIp, createRateLimiter, parseRateLimitPerMinute } from "@/lib/rate-limit";
import { isSafeId } from "@/lib/runs";

/** One limiter per process, shared by propose and confirm (see rate-limit.ts). */
const limiter = createRateLimiter({
  limit: parseRateLimitPerMinute(process.env.RATE_LIMIT_PER_MINUTE),
});

const requestSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("propose"),
    chatId: z.string(),
    turnId: z.string().max(200).optional(),
    quote: quoteSchema,
    live: liveInputSchema.optional(),
  }),
  z.object({
    action: z.literal("confirm"),
    decisionId: z.string().min(1).max(64),
    consent: z.boolean(),
    callbackRequested: z.boolean().optional(),
    details: z
      .record(z.string().max(40), z.union([z.string().max(120), z.number(), z.boolean()]))
      .optional(),
  }),
]);

/**
 * The pause in the loop. A quote is proposed here, checked against the evidence the
 * server recorded for the turn, and only then can a second call bind it. Every
 * outcome lands in the event log, so timing and refusals are measurable.
 */
export async function POST(request: Request): Promise<Response> {
  // Before body parsing: proposal minting writes to the store, so it is
  // limited like the paid endpoint it backs.
  const decision = limiter.allow(clientIp(request.headers));
  if (!decision.allowed) {
    return Response.json(
      { error: "Too many requests from this connection. Wait a moment, then try again." },
      {
        status: 429,
        headers: { "Retry-After": String(Math.ceil(decision.retryAfterMs / 1000)) },
      },
    );
  }
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Malformed decision." }, { status: 400 });
  }
  const input = parsed.data;

  if (input.action === "propose") {
    if (!isSafeId(input.chatId)) {
      return Response.json({ error: "A chat id is required." }, { status: 400 });
    }
    const result = await proposeDecision({
      chatId: input.chatId,
      turnId: input.turnId,
      quote: input.quote,
      live: input.live,
    });
    if (result.status === "blocked") {
      return Response.json({ error: result.message, code: result.code }, { status: 409 });
    }
    return Response.json({
      decisionId: result.decisionId,
      at: result.at,
      quote: result.quote,
      evidence: result.evidence,
    });
  }

  const result = await confirmDecision({
    decisionId: input.decisionId,
    consent: input.consent,
    callbackRequested: input.callbackRequested,
    details: input.details,
  });
  if (result.status === "blocked") {
    return Response.json({ error: result.message, code: result.code }, { status: 409 });
  }
  return Response.json({
    reference: result.reference,
    at: result.at,
    decisionMs: result.decisionMs,
    callbackRequested: result.callbackRequested,
    details: result.details,
  });
}
