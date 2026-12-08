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
import { pipeJsonRender } from "@json-render/core";
import { uiCatalog } from "@/lib/catalog";
import { cannotBePricedWithTools, declinedDetails } from "@/lib/intake";
import { missingRequiredDetails, requirementsForTools, toolsForText } from "@/lib/requirements";
import { incomeRedactions } from "@/lib/redact";
import { isSafeId, journalRun, openRunJournal, type RunChunk } from "@/lib/runs";
import { tools } from "@/lib/tools";
import { SYSTEM_RULES } from "@/lib/system-prompt";
import { clientIp, createRateLimiter, parseRateLimitPerMinute } from "@/lib/rate-limit";
import { createModelSelector, modelIdsFromEnv } from "@/lib/model-fallback";

export const maxDuration = 60;

/**
 * One limiter and one model selector per process. The limiter counts per
 * connection (see rate-limit.ts for what that does and does not promise);
 * the selector retires the primary model the first time a stream fails
 * because the ID itself is gone, so the caller's retry lands on the
 * fallback instead of the same dead ID (see model-fallback.ts).
 */
const limiter = createRateLimiter({
  limit: parseRateLimitPerMinute(process.env.RATE_LIMIT_PER_MINUTE),
});
const modelIds = modelIdsFromEnv();
const models = createModelSelector(modelIds.primary, modelIds.fallback);

export async function POST(req: Request): Promise<Response> {
  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    return Response.json(
      { error: "Comparisons need GOOGLE_GENERATIVE_AI_API_KEY on the server." },
      { status: 503 },
    );
  }

  // Before any body parsing or model spend: a connection over its window
  // gets a plain 429 it can back off from, whatever it sent.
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

  const body = (await req.json().catch(() => null)) as { id?: unknown; messages?: unknown } | null;
  if (!isSafeId(body?.id)) {
    return Response.json({ error: "A chat id is required." }, { status: 400 });
  }
  const messages = Array.isArray(body?.messages) ? (body.messages as UIMessage[]) : [];

  // Gemini retires model IDs for new API keys without notice (2.5 Flash now 404s for
  // keys created after the cut-over), so the ID is overridable from the environment and
  // the selector retires a dead primary in favour of the fallback (see model-fallback.ts).
  const modelId = models.current();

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

  const gate =
    missing.length > 0
      ? `\n\nTHIS TURN: the person has not given ${missing.join(", ")}. Do not call a tool. Emit exactly one IntakeCard with these fields: ${missing.join(", ")}. Put no figures in it.${
          uncollectable.length > 0
            ? ` If ${uncollectable.join(", ")} is not clear from the question, ask for it in one short sentence instead of guessing.`
            : ""
        }`
      : unpriceable
        ? `\n\nTHIS TURN: no tool can answer this from the data. Do not call a tool. Emit exactly one UnavailableCard: name the gap, say what is missing, what you can still do, and the next step. Put no figures in it.`
        : declined
          ? `\n\nTHIS TURN: the person declined to share details. Do not call a tool. Answer generally in prose. If a priced answer would need the missing details, add one UnavailableCard that says so and offers what you can still explain.`
          : "";

  const result = streamText({
    model: google(modelId),
    system: `${SYSTEM_RULES}\n\n${uiCatalog.prompt()}${gate}`,
    messages: await convertToModelMessages(messages),
    tools,
    onError: ({ error }) => {
      if (models.noteError(error)) {
        console.error(
          `[model] ${modelId} is unavailable; subsequent requests use ${models.current()}.`,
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
    redact: incomeRedactions(latestUserText),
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
