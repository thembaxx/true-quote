import { storeModeFor } from "@/lib/data-dir";
import { store } from "@/lib/db";
import { guardPostRequest, readJsonWithLimit } from "@/lib/request-guard";
import { clientIp, createRateLimiter } from "@/lib/rate-limit";
import { cloudVoices } from "@/lib/speech";

const limiter = createRateLimiter({ limit: 10 });
const globalLimit = createRateLimiter({ limit: 60 });
const noStore = { "Cache-Control": "private, no-store" };
type Cloud = keyof typeof cloudVoices;
function isCloud(value: unknown): value is Cloud {
  return typeof value === "string" && Object.hasOwn(cloudVoices, value);
}
function config(provider: Cloud) {
  if (!storeModeFor().persistent) return null;
  const region = process.env.AZURE_SPEECH_REGION?.trim() ?? "";
  if (provider === "azure" && !/^[a-z0-9]+$/.test(region)) return null;
  const keys = {
    azure: process.env.AZURE_SPEECH_KEY,
    gemini:
      process.env.GEMINI_TTS_API_KEY?.trim() ||
      (process.env.GEMINI_TTS_ENABLED === "1"
        ? process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GEMINI_API_KEY
        : undefined),
    elevenlabs: process.env.ELEVENLABS_API_KEY,
  };
  const limits = {
    azure: process.env.AZURE_SPEECH_MONTHLY_LIMIT ?? 500000,
    gemini: process.env.GEMINI_TTS_MONTHLY_LIMIT ?? 10000,
    elevenlabs: process.env.ELEVENLABS_MONTHLY_LIMIT ?? 10000,
  };
  const key = keys[provider]?.trim();
  const limit = Number(limits[provider]);
  if (!key || !Number.isSafeInteger(limit) || limit < 1) return null;
  return { key, region, limit: provider === "azure" ? Math.min(limit, 500000) : limit };
}
export function GET() {
  const providers = Object.keys(cloudVoices).filter((p) => isCloud(p) && config(p));
  return Response.json({ available: providers.length > 0, providers }, { headers: noStore });
}
function reject(status: number) {
  return new Response(null, { status, headers: noStore });
}

export async function POST(request: Request) {
  const guard = guardPostRequest(request);
  if (guard) return guard;

  const clientDecision = limiter.allow(clientIp(request.headers));
  if (!clientDecision.allowed) {
    return new Response(null, {
      status: 429,
      headers: {
        ...noStore,
        "Retry-After": String(Math.ceil(clientDecision.retryAfterMs / 1000)),
      },
    });
  }
  const globalDecision = globalLimit.allow("speech");
  if (!globalDecision.allowed) {
    return new Response(null, {
      status: 429,
      headers: {
        ...noStore,
        "Retry-After": String(Math.ceil(globalDecision.retryAfterMs / 1000)),
      },
    });
  }
  const body = await readJsonWithLimit(request, 24000);
  if (body.status !== "ok") return reject(body.status === "too-large" ? 413 : 400);
  const {
    text,
    voice,
    consent,
    provider = "azure",
  } = (body.value ?? {}) as Record<string, unknown>;
  if (
    consent !== true ||
    typeof text !== "string" ||
    !text.trim() ||
    text.length > 4000 ||
    Array.from(text).some((c) => c < " " && !["\t", "\r", "\n"].includes(c)) ||
    typeof voice !== "string" ||
    !isCloud(provider) ||
    !Object.hasOwn(cloudVoices[provider], voice)
  )
    return reject(400);
  const settings = config(provider);
  if (!settings) return reject(503);
  const escaped = text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const units = provider === "azure" ? escaped.length : text.length;
  // Keep the original Azure month keys so existing reservations still count.
  const month = (provider === "azure" ? "" : provider + ":") + new Date().toISOString().slice(0, 7);
  let reservedUnits = 0;
  const refund = () => {
    if (!reservedUnits) return;
    try {
      store()
        .prepare("UPDATE speech_usage SET used = MAX(0, used - ?) WHERE month = ?")
        .run(reservedUnits, month);
      reservedUnits = 0;
    } catch {
      /* Best-effort quota refund on upstream failure. */
    }
  };
  try {
    if (units > settings.limit) return reject(429);
    const reserved = store()
      .prepare(`INSERT INTO speech_usage(month,used) VALUES (?,?)
  ON CONFLICT(month) DO UPDATE SET used=used+excluded.used WHERE used+excluded.used<=?`)
      .run(month, units, settings.limit);
    if (!reserved.changes) return reject(429);
    reservedUnits = units;
    const init: RequestInit = {
      method: "POST",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(30000)]),
    };
    if (provider === "gemini") {
      const response = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/interactions",
        {
          ...init,
          headers: { "Content-Type": "application/json", "x-goog-api-key": settings.key },
          body: JSON.stringify({
            model: "gemini-3.8-flash-lite-tts",
            store: false,
            input: [
              {
                type: "user_input",
                content: [
                  {
                    type: "text",
                    text,
                    annotations: [
                      {
                        type: "speech_metadata",
                        style: "Clear, calm South African English. Read figures carefully.",
                      },
                    ],
                  },
                ],
              },
            ],
            response_format: { type: "audio", mime_type: "audio/wav" },
            generation_config: { speech_config: [{ voice }] },
          }),
        },
      );
      if (!response.ok) {
        refund();
        return reject(502);
      }
      const data = (await response.json()) as {
        steps?: { type: string; content?: { type: string; data?: string }[] }[];
      };
      const audio = data.steps
        ?.filter((s) => s.type === "model_output")
        .flatMap((s) => s.content ?? [])
        .findLast((c) => c.type === "audio")?.data;
      if (typeof audio !== "string") {
        refund();
        return reject(502);
      }
      const wave = Buffer.from(audio, "base64");
      if (
        wave.length <= 44 ||
        wave.toString("ascii", 0, 4) !== "RIFF" ||
        wave.toString("ascii", 8, 12) !== "WAVE"
      ) {
        refund();
        return reject(502);
      }
      return new Response(wave, { headers: { ...noStore, "Content-Type": "audio/wav" } });
    }
    if (provider === "elevenlabs") {
      return mp3(
        await fetch(
          "https://api.elevenlabs.io/v1/text-to-speech/" + voice + "?output_format=mp3_44100_128",
          {
            ...init,
            headers: { "Content-Type": "application/json", "xi-api-key": settings.key },
            body: JSON.stringify({ text, model_id: "eleven_v3" }),
          },
        ),
        refund,
      );
    }
    const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${voice.slice(0, 5)}"><voice name="${voice}">${escaped}</voice></speak>`;
    const response = await fetch(
      `https://${settings.region}.tts.speech.microsoft.com/cognitiveservices/v1`,
      {
        ...init,
        headers: {
          "Ocp-Apim-Subscription-Key": settings.key,
          "Content-Type": "application/ssml+xml",
          "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
          "User-Agent": "QuoteDesk",
        },
        body: ssml,
      },
    );
    return mp3(response, refund);
  } catch {
    refund();
    return reject(503);
  }
}
function mp3(response: Response, refund: () => void) {
  if (!response.ok || !response.headers.get("content-type")?.startsWith("audio/")) {
    refund();
    return reject(502);
  }
  return new Response(response.body, { headers: { ...noStore, "Content-Type": "audio/mpeg" } });
}
