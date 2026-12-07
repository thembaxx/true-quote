import { z } from "zod";
import { confirmDecision, liveInputSchema, proposeDecision, quoteSchema } from "@/lib/decisions";
import { isSafeId } from "@/lib/runs";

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
      .record(
        z.string().max(40),
        z.union([z.string().max(120), z.number(), z.boolean()]),
      )
      .optional(),
  }),
]);

/**
 * The pause in the loop. A quote is proposed here, checked against the evidence the
 * server recorded for the turn, and only then can a second call bind it. Every
 * outcome lands in the event log, so timing and refusals are measurable.
 */
export async function POST(request: Request): Promise<Response> {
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
