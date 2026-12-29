import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { guardPostRequest, readJsonWithLimit } from "@/lib/request-guard";
import { clientIp, createRateLimiter } from "@/lib/rate-limit";
import { QuoteFailure } from "@/lib/insurers/gateway";
import { exerciseProvider } from "@/lib/insurers/registry";

const requestSchema = z.strictObject({
  provider: z.string().regex(/^[a-z0-9-]{1,40}$/),
  scenario: z.string().regex(/^[a-z0-9-]{1,64}$/),
  requestId: z.string().uuid(),
  confirmSyntheticTest: z.literal(true),
});
const perClient = createRateLimiter({ limit: 6 });
const total = createRateLimiter({ limit: 20 });
const used = new Map<string, number>();

function reply(status: number, body: unknown) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

// Internal operator only. No public questionnaire or production capability.
export async function POST(request: Request) {
  const token = process.env.INSURANCE_SANDBOX_TOKEN;
  if (
    process.env.INSURANCE_SANDBOX_ENABLED !== "1" ||
    !token ||
    !/^[\x21-\x7e]{32,256}$/.test(token)
  )
    return reply(404, { error: "disabled" });
  const denied = guardPostRequest(request);
  if (denied) return reply(denied.status, { error: "invalid_request" });
  const expected = Buffer.from("Bearer " + token);
  const actual = Buffer.from(request.headers.get("authorization") ?? "");
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual))
    return reply(401, { error: "unauthorised" });
  if (!perClient.allow(clientIp(request.headers)).allowed || !total.allow("sandbox").allowed)
    return reply(429, { error: "rate_limited" });
  const body = await readJsonWithLimit(request, 1024);
  if (body.status !== "ok")
    return reply(body.status === "too-large" ? 413 : 400, { error: "invalid_request" });
  const parsed = requestSchema.safeParse(body.value);
  if (!parsed.success) return reply(400, { error: "invalid_request" });
  const { requestId, provider, scenario } = parsed.data;
  // Reserve before dispatch, including ambiguous timeouts. Never retry a POST.
  const now = Date.now();
  for (const [id, expiry] of used) if (expiry <= now) used.delete(id);
  const nonce = requestId.toLowerCase();
  if (used.has(nonce)) return reply(409, { error: "duplicate_request" });
  used.set(nonce, now + 15 * 60_000);
  try {
    const result = await exerciseProvider(provider, scenario, request.signal);
    return reply(200, { requestId, ...result });
  } catch (error) {
    const code = error instanceof QuoteFailure ? error.code : "upstream";
    return reply(code === "timeout" ? 504 : code === "unavailable" ? 503 : 502, { error: code });
  }
}
