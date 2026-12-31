import { z } from "zod";
import {
  confirmDecision,
  liveInputSchema,
  pendingDecisionChatId,
  proposeDecision,
  quoteSchema,
} from "@/lib/decisions";
import { ownerMatches, ownerTokenFrom } from "@/lib/chat-owner";
import {
  clientIp,
  createRateLimiter,
  parseGlobalRateLimitPerMinute,
  parseRateLimitPerMinute,
} from "@/lib/rate-limit";
import { guardPostRequest, readJsonWithLimit } from "@/lib/request-guard";
import { isSafeId } from "@/lib/runs";

/** One limiter per process, shared by propose and confirm (see rate-limit.ts). */
const limiter = createRateLimiter({
  limit: parseRateLimitPerMinute(process.env.RATE_LIMIT_PER_MINUTE),
});

/**
 * Instance-wide backstop, as on the generate route: this endpoint writes to the store, so
 * rotating connection identities must still meet a ceiling. Per-connection first, so one
 * spamming connection cannot burn the shared budget (see generate-ui/route.ts).
 */
const globalLimiter = createRateLimiter({
  limit: parseGlobalRateLimitPerMinute(process.env.GLOBAL_RATE_LIMIT_PER_MINUTE),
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
  const globalDecision = globalLimiter.allow("global");
  if (!globalDecision.allowed) {
    return Response.json(
      { error: "Too many requests right now. Wait a moment, then try again." },
      {
        status: 429,
        headers: { "Retry-After": String(Math.ceil(globalDecision.retryAfterMs / 1000)) },
      },
    );
  }
  const guard = guardPostRequest(request);
  if (guard) return guard;
  const read = await readJsonWithLimit(request);
  if (read.status === "too-large") {
    return Response.json({ error: "That request is too large." }, { status: 413 });
  }
  const parsed = requestSchema.safeParse(read.status === "ok" ? read.value : null);
  if (!parsed.success) {
    return Response.json({ error: "Malformed decision." }, { status: 400 });
  }
  const input = parsed.data;

  const ownerToken = ownerTokenFrom(request);

  if (input.action === "propose") {
    if (!isSafeId(input.chatId)) {
      return Response.json({ error: "A chat id is required." }, { status: 400 });
    }
    if (!ownerMatches(input.chatId, ownerToken)) {
      return Response.json(
        { error: "This comparison belongs to another session. Start a fresh comparison." },
        { status: 403 },
      );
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

  // Ownership is checked against the pending row's chat id. A mismatch
  // answers exactly like an unknown decision, so a caller learns nothing
  // about whether the decision id exists.
  const decisionChat = pendingDecisionChatId(input.decisionId);
  if (decisionChat !== null && !ownerMatches(decisionChat, ownerToken)) {
    return Response.json(
      {
        error: "That quote is no longer in play. Ask for the comparison again.",
        code: "unknown_decision",
      },
      { status: 409 },
    );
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
