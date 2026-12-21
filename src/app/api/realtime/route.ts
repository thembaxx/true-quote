import { google } from "@ai-sdk/google";
import { BET_VOICE } from "@/lib/bets";
import { storeModeFor } from "@/lib/data-dir";
import { store } from "@/lib/db";
import { guardPostRequest, readJsonWithLimit } from "@/lib/request-guard";
import { clientIp, createRateLimiter } from "@/lib/rate-limit";
import { liveConfig, liveModel, callDuration } from "@/lib/realtime";

const client = createRateLimiter({ limit: 3 });
const globalLimit = createRateLimiter({ limit: 10 });
const headers = { "Cache-Control": "private, no-store" };
function settings() {
  const key =
    process.env.GEMINI_LIVE_API_KEY?.trim() ||
    process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim() ||
    process.env.GEMINI_API_KEY?.trim();
  const limit = Number(process.env.GEMINI_LIVE_MONTHLY_LIMIT ?? 100);
  return BET_VOICE && key && Number.isSafeInteger(limit) && limit > 0 && storeModeFor().persistent
    ? { key, limit }
    : null;
}
export function GET() {
  return Response.json({ available: !!settings() }, { headers });
}
function reject(status: number) {
  return new Response(null, { status, headers });
}

export async function POST(request: Request) {
  const guard = guardPostRequest(request);
  if (guard) return guard;
  if (new URL(request.url).searchParams.get("consent") !== "1") return reject(400);
  const config = settings();
  if (!config) return reject(503);
  if (!client.allow(clientIp(request.headers)).allowed || !globalLimit.allow("live").allowed)
    return reject(429);
  const body = await readJsonWithLimit(request, 16000);
  if (body.status !== "ok") return reject(body.status === "too-large" ? 413 : 400);
  try {
    const month = "live:" + new Date().toISOString().slice(0, 7);
    const reserved = store()
      .prepare(`INSERT INTO speech_usage(month,used) VALUES (?,1)
 ON CONFLICT(month) DO UPDATE SET used=used+1 WHERE used<?`)
      .run(month, config.limit);
    if (!reserved.changes) return reject(429);
    // Lock the setup on the server. Never mint an unrestricted token from browser input.
    const setup = google.experimental_realtime(liveModel).buildSessionConfig!(liveConfig);
    const now = Date.now();
    const expires = now + callDuration + 60_000;
    const response = await fetch("https://generativelanguage.googleapis.com/v1alpha/auth_tokens", {
      method: "POST",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(10000)]),
      headers: { "Content-Type": "application/json", "x-goog-api-key": config.key },
      body: JSON.stringify({
        uses: 1,
        expireTime: new Date(expires).toISOString(),
        newSessionExpireTime: new Date(now + 60000).toISOString(),
        bidiGenerateContentSetup: setup,
      }),
    });
    if (!response.ok) return reject(response.status === 429 ? 429 : 502);
    const data = await response.json();
    if (typeof data.name !== "string" || !data.name.startsWith("auth_tokens/")) return reject(502);
    return Response.json(
      {
        token: data.name,
        url: "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained",
        expiresAt: Math.floor(expires / 1000),
      },
      { headers },
    );
  } catch {
    return reject(503);
  }
}
