import { z } from "zod";
import { EVENT_NAMES, summarise } from "@/lib/events";
import { readEvents, recordEvent } from "@/lib/event-store";

const eventSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.enum(EVENT_NAMES),
  at: z.number().int().positive(),
  turnId: z.string().max(64).optional(),
  turnOk: z.boolean().optional(),
  figures: z.number().int().min(0).optional(),
  traced: z.number().int().min(0).optional(),
  calls: z.number().int().min(0).optional(),
  errorCount: z.number().int().min(0).optional(),
  productId: z.string().max(80).optional(),
  category: z.string().max(20).optional(),
  monthlyZar: z.number().min(0).optional(),
  decisionMs: z.number().min(0).optional(),
  reference: z.string().max(40).optional(),
});

export async function POST(request: Request): Promise<Response> {
  const parsed = eventSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Malformed event." }, { status: 400 });
  }

  await recordEvent(parsed.data);
  return new Response(null, { status: 204 });
}

export async function GET(): Promise<Response> {
  return Response.json(summarise(await readEvents()));
}
