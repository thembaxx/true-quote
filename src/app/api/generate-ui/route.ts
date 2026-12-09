import { google } from "@ai-sdk/google";
import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  stepCountIs,
  streamText,
  toUIMessageStream,
  type UIMessage,
} from "ai";
import { after } from "next/server";
import { z } from "zod";
import { pipeJsonRender } from "@json-render/core";
import { uiCatalog } from "@/lib/catalog";
import { cannotBePricedWithTools, declinedDetails } from "@/lib/intake";
import { missingRequiredDetails, requirementsForTools, toolsForText } from "@/lib/requirements";
import { dobRedactions, incomeRedactions } from "@/lib/redact";
import { isSafeId, journalRun, openRunJournal, type RunChunk } from "@/lib/runs";
import { tools } from "@/lib/tools";
import { SYSTEM_RULES } from "@/lib/system-prompt";
import {
  clientIp,
  createRateLimiter,
  parseGlobalRateLimitPerMinute,
  parseRateLimitPerMinute,
} from "@/lib/rate-limit";
import { createModelSelector, FLOVIA_STAGE, modelIdsFromEnv } from "@/lib/model-fallback";
import { floviaConfigFromEnv } from "@/lib/flovia";
import { createFloviaLanguageModel } from "@/lib/flovia-model";

export const maxDuration = 60;

/**
 * Two limiters and one model selector per process. The per-connection
 * limiter counts per connection and the global limiter caps the instance's
 * total model spend per minute even when connection keys are spoofed (see
 * rate-limit.ts for what each does and does not promise); the selector
 * retires a stage the first time a stream fails because its model ID itself
 * is gone, so the caller's retry lands on the next stage instead of the same
 * dead ID (see model-fallback.ts). The last stage is Flovia, when a Flovia
 * key is configured: its generation endpoint has no native tool calling, so
 * `flovia-model.ts` emulates the SDK tool loop over single-text generations
 * and the local engines and grounding checks are unchanged.
 */
const limiter = createRateLimiter({
  limit: parseRateLimitPerMinute(process.env.RATE_LIMIT_PER_MINUTE),
});
const globalLimiter = createRateLimiter({
  limit: parseGlobalRateLimitPerMinute(process.env.GLOBAL_RATE_LIMIT_PER_MINUTE),
});
const modelIds = modelIdsFromEnv();
const flovia = floviaConfigFromEnv();
const models = createModelSelector(modelIds.primary, modelIds.fallback, {
  flovia: flovia.enabled,
  startWithFlovia: flovia.enabled && !process.env.GOOGLE_GENERATIVE_AI_API_KEY,
});
const floviaModel = flovia.enabled ? createFloviaLanguageModel(flovia) : null;

/** Hard caps on the request body, checked before any model spend. */
const MAX_BODY_BYTES = 1_048_576;
const MAX_MESSAGES = 100;
const MAX_PARTS_PER_MESSAGE = 50;
const MAX_PART_TEXT_CHARS = 20_000;
const MAX_OUTPUT_TOKENS = 8192;

/**
 * The shape the desk sends: a chat id and the transcript so far. Anything
 * else is malformed rather than cast — the transcript is fed to the model,
 * so its size and structure are bounded here as strictly as the tool inputs
 * are. Part fields beyond type/text pass through untouched (tool results).
 */
const partSchema = z.looseObject({
  type: z.string().min(1).max(64),
  text: z.string().max(MAX_PART_TEXT_CHARS).optional(),
});
const messageSchema = z.looseObject({
  role: z.enum(["user", "assistant", "system"]),
  parts: z.array(partSchema).max(MAX_PARTS_PER_MESSAGE).optional(),
});
const bodySchema = z.object({
  id: z.unknown().optional(),
  messages: z.array(messageSchema).max(MAX_MESSAGES).optional(),
});

export async function POST(req: Request): Promise<Response> {
  // Either model key can answer: Google normally, Flovia when it is the only
  // key configured or after both Google model IDs have been retired. The
  // Flovia config is read per request like the Google key check; the
  // selector and model instance above are process-lifetime, like the model
  // IDs, so keys are a deploy-time setting.
  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY && !floviaConfigFromEnv().enabled) {
    return Response.json(
      {
        error:
          "Comparisons need a model key on the server (GOOGLE_GENERATIVE_AI_API_KEY or FLOVIA_API_KEY).",
      },
      { status: 503 },
    );
  }

  // Before any body parsing or model spend: the instance-wide cap first
  // (it holds even when connection keys are spoofed), then the
  // per-connection window. Over either gets a plain 429 with Retry-After
  // that a caller can back off from, whatever it sent.
  const globalDecision = globalLimiter.allow("global");
  if (!globalDecision.allowed) {
    return Response.json(
      { error: "Too many comparisons right now. Wait a moment, then try again." },
      {
        status: 429,
        headers: { "Retry-After": String(Math.ceil(globalDecision.retryAfterMs / 1000)) },
      },
    );
  }
  const decision = limiter.allow(clientIp(req.headers));
  if (!decision.allowed) {
    return Response.json(
      { error: "Too many comparisons from this connection. Wait a moment, then try again." },
      {
        status: 429,
        headers: { "Retry-After": String(Math.ceil(decision.retryAfterMs / 1000)) },
      },
    );
  }

  const declaredBytes = Number(req.headers.get("content-length") ?? 0);
  if (Number.isFinite(declaredBytes) && declaredBytes > MAX_BODY_BYTES) {
    return Response.json({ error: "That request is too large." }, { status: 413 });
  }
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Malformed comparison request." }, { status: 400 });
  }
  const body = parsed.data;
  if (!isSafeId(body.id)) {
    return Response.json({ error: "A chat id is required." }, { status: 400 });
  }
  // Normalise once: every message carries a parts array from here on, so the
  // text reads below cannot throw on a part-less message.
  const messages = (body.messages ?? []).map((message) => ({
    ...message,
    parts: message.parts ?? [],
  })) as unknown as UIMessage[];

  // Gemini retires model IDs for new API keys without notice (2.5 Flash now 404s for
  // keys created after the cut-over), so the ID is overridable from the environment and
  // the selector retires a dead stage in favour of the next one (see model-fallback.ts):
  // Gemini primary, Gemini fallback, then Flovia when configured.
  const stage = models.current();
  const model =
    stage === FLOVIA_STAGE && floviaModel
      ? floviaModel
      : google(stage === FLOVIA_STAGE ? modelIds.fallback : stage);

  // A turn that has not supplied a required detail must not be priced with an
  // invented one. Read the person's own words, then close the tools for the
  // first step so the model has to ask instead of calling a search.
  const latestUserText =
    [...messages]
      .reverse()
      .find((message) => message.role === "user")
      ?.parts.map((part) => (part.type === "text" ? part.text : ""))
      .join(" ") ?? "";
  const missing = missingRequiredDetails(latestUserText);
  const uncollectable = requirementsForTools(toolsForText(latestUserText))
    .filter((requirement) => requirement.field === null)
    .map((requirement) => requirement.input);
  const unpriceable = cannotBePricedWithTools(latestUserText);
  const declined = declinedDetails(latestUserText);

  // Measurement only: which fields the guard had to ask for, never their values.
  if (missing.length > 0 || uncollectable.length > 0) {
    console.info(
      `[intake] missing=${missing.join(",") || "-"} uncollectable=${uncollectable.join(",") || "-"}`,
    );
  }

  const gate = unpriceable
    ? `\n\nTHIS TURN: no tool can answer this from the data. Do not call a tool. Emit exactly one UnavailableCard: name the gap, say what is missing, what you can still do, and the next step. Put no figures in it.`
    : missing.length > 0
      ? `\n\nTHIS TURN: the person has not given ${missing.join(", ")}. Do not call a tool. Emit exactly one IntakeCard with these fields: ${missing.join(", ")}. Put no figures in it.${
          uncollectable.length > 0
            ? ` If ${uncollectable.join(", ")} is not clear from the question, ask for it in one short sentence instead of guessing.`
            : ""
        }`
      : declined
        ? `\n\nTHIS TURN: the person declined to share details. Do not call a tool. Answer generally in prose. If a priced answer would need the missing details, add one UnavailableCard that says so and offers what you can still explain.`
        : "";

  let modelMessages;
  try {
    modelMessages = await convertToModelMessages(messages);
  } catch {
    return Response.json({ error: "Malformed comparison request." }, { status: 400 });
  }

  const result = streamText({
    model,
    system: `${SYSTEM_RULES}\n\n${uiCatalog.prompt()}${gate}`,
    messages: modelMessages,
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    tools,
    onError: ({ error }) => {
      if (models.noteError(error)) {
        console.error(
          `[model] ${stage} is unavailable; subsequent requests use ${models.current()}.`,
        );
      }
    },
    stopWhen: stepCountIs(8),
    prepareStep:
      missing.length > 0 || unpriceable || declined
        ? ({ stepNumber }) => (stepNumber === 0 ? { toolChoice: "none" as const } : {})
        : undefined,
  });

  // The id is minted here so the journal, the browser and the decision endpoint all name
  // the same turn. Without it the client invents its own id and no lock can be checked.
  const uiStream = toUIMessageStream({
    stream: result.fullStream,
    tools,
    originalMessages: messages,
    generateMessageId: () => crypto.randomUUID(),
  });

  // The browser and the journal read the same frames. The run is recorded even if the
  // tab closes halfway, and the log is what the resume endpoint replays and what the
  // decision endpoint checks a lock against. A host whose disk is read-only still gets
  // its answer: without a journal the turn is not on record, so a lock against it is
  // refused rather than checked against nothing.
  const journal = await openRunJournal(body.id, {
    redact: [...incomeRedactions(latestUserText), ...dobRedactions(latestUserText)],
  }).catch((error: unknown) => {
    console.error("run journal unavailable", error);
    return null;
  });

  const rendered = pipeJsonRender(uiStream);
  if (!journal) {
    return createUIMessageStreamResponse({ stream: rendered });
  }

  const [toBrowser, toJournal] = rendered.tee();
  const recording = journalRun(journal, toJournal as ReadableStream<RunChunk>);
  after(async () => {
    try {
      await recording;
    } catch (error) {
      console.error("run journal failed", error);
    }
  });

  return createUIMessageStreamResponse({ stream: toBrowser });
}
