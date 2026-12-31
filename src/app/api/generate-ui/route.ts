import { createGoogleGenerativeAI, google } from "@ai-sdk/google";
import { logServerEvent, safeErrorName } from "@/lib/log";
import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  stepCountIs,
  streamText,
  toUIMessageStream,
  type LanguageModel,
  type UIMessage,
} from "ai";
import { after } from "next/server";
import { z } from "zod";
import { pipeJsonRender } from "@json-render/core";
import { uiCatalog } from "@/lib/catalog";
import {
  cannotBePricedWithTools,
  declinedDetails,
  formatStatedDetails,
  householdBeyondPricingRange,
  mergeStatedDetails,
  networkQuestion,
} from "@/lib/intake";
import { createGateCardModel, gateCardFor } from "@/lib/gate-card";
import {
  canPriceDespiteDecline,
  isConceptualOnly,
  missingRequiredDetails,
  requirementsForTools,
  toolsForText,
} from "@/lib/requirements";
import { isUnregisteredKindAsk, PRODUCTS } from "@/lib/products";
import { CATEGORY_LABEL, type DeskCategory } from "@/lib/categories";
import { correctedIntent, parseIntent } from "@/lib/intent";
import { comparisonPlan } from "@/lib/comparison-plan";
import { createDeterministicToolModel } from "@/lib/deterministic-model";
import {
  modelSurfaceFor,
  parseBuilderOnlyCategories,
  parsePausedCategories,
  parseRevertPauseRate,
  parseRevertPauseWindow,
} from "@/lib/kill-switch";
import { rollingRevertRate } from "@/lib/events";
import { staleCategories } from "@/lib/freshness-guard";
import { readSpend, tryReserveModelTurn } from "@/lib/spend-guard";
import { readEvents, recordEvent } from "@/lib/event-store";
import { dobRedactions, incomeRedactions } from "@/lib/redact";
import { gpRequestSchema, type GpRequest } from "@/lib/annual-handoff";
import { verifiedAnnualRequest } from "@/lib/annual-proof";
import { claimAnnualRevision, bindAnnualTurn, releaseAnnualRevision } from "@/lib/annual-revisions";
import { gpPairCohort, resolveGpPair } from "@/lib/gp-comparison";
import { gpPilotEnabled } from "@/lib/kill-switch";
import { waitForTurn, isSafeId, journalRun, openRunJournal, type RunChunk } from "@/lib/runs";
import { tools } from "@/lib/tools";
import { SYSTEM_RULES } from "@/lib/system-prompt";
import { withReplyBlocksPrompt } from "@/lib/reply-block-prompt";
import {
  clientIp,
  createRateLimiter,
  parseGlobalRateLimitPerMinute,
  parseRateLimitPerMinute,
} from "@/lib/rate-limit";
import {
  createModelSelector,
  FLOVIA_STAGE,
  modelIdsFromEnv,
  routingOptions,
} from "@/lib/model-fallback";
import { floviaConfigFromEnv } from "@/lib/flovia";
import { createFloviaLanguageModel } from "@/lib/flovia-model";
import { guardPostRequest, readJsonWithLimit } from "@/lib/request-guard";
import { claimChatOwner, ownerTokenFrom } from "@/lib/chat-owner";

export const maxDuration = 60;

/**
 * Coarse pilot telemetry for the rerun decision: the outcome the server
 * reached, joined to the client journey stages by requestId. No inputs,
 * figures or household detail. Fire-and-forget: a telemetry failure never
 * breaks a turn, and a deterministic id keeps a retried send from counting
 * twice.
 */
function recordRerun(
  chatId: string,
  request: GpRequest | undefined,
  outcome: "verified" | "rejected-unavailable" | "rejected-unverified",
): void {
  void recordEvent({
    id: request ? `gp-rerun:${request.requestId}:${outcome}` : `gp-rerun:${chatId}:${Date.now()}`,
    name: "gp_rerun",
    at: Date.now(),
    ...(request
      ? { turnId: request.source, visits: request.visits, requestId: request.requestId }
      : {}),
    chatId,
    reason: outcome,
  }).catch(() => {
    /* Telemetry is best effort. */
  });
}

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
const googleApiKey = () =>
  process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim() || process.env.GEMINI_API_KEY?.trim() || "";

const models = createModelSelector(modelIds.primary, modelIds.fallback, {
  flovia: flovia.enabled,
  startWithFlovia: flovia.enabled && !googleApiKey(),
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

/** Builds the model for a fallback stage; tests inject a mock through it. */
export type ModelFactory = (stage: string) => LanguageModel;

function defaultModelFactory(stage: string): LanguageModel {
  if (stage === FLOVIA_STAGE && floviaModel) return floviaModel;
  const modelId = stage === FLOVIA_STAGE ? modelIds.fallback : stage;
  const apiKey = googleApiKey();
  return apiKey && !process.env.GOOGLE_GENERATIVE_AI_API_KEY
    ? createGoogleGenerativeAI({ apiKey })(modelId)
    : google(modelId);
}

export function createGenerateHandler(
  makeModel: ModelFactory = defaultModelFactory,
  scheduleAfter: (task: () => Promise<void>) => void = (task) => {
    after(task);
  },
  generationBudgetMs = maxDuration * 1000 - 5000,
) {
  return async function POST(req: Request): Promise<Response> {
    // Request start, for the journalled answer duration. The missing-key
    // 503 is decided below, after the gate and the deterministic fast path
    // have had their turn: neither spends a provider call, so neither may
    // be blocked by a missing model key (plan 037 Stream B).
    const requestStartedAt = Date.now();

    // Before any body parsing or model spend: the per-connection window first, then the
    // instance-wide cap. Order matters for abuse: a single connection spamming past its
    // own limit must not consume the global budget everyone else depends on, while a
    // distributed flood still meets the global cap on its first request per identity.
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

    const guard = guardPostRequest(req);
    if (guard) return guard;
    const read = await readJsonWithLimit(req, MAX_BODY_BYTES);
    if (read.status === "too-large") {
      return Response.json({ error: "That request is too large." }, { status: 413 });
    }
    const parsed = bodySchema.safeParse(read.status === "ok" ? read.value : null);
    if (!parsed.success) {
      return Response.json({ error: "Malformed comparison request." }, { status: 400 });
    }
    const body = parsed.data;
    if (!isSafeId(body.id)) {
      return Response.json({ error: "A chat id is required." }, { status: 400 });
    }
    const chatId = body.id;
    // Bind a client-supplied chat id to this browser's opaque HttpOnly cookie
    // on the first live request. A mismatched cookie is refused before any
    // rerun claim, journal write or model spend, and every response after the
    // claim carries the cookie so the first turn cannot lose it.
    const ownership = claimChatOwner(chatId, ownerTokenFrom(req));
    if (!ownership.ok) {
      return Response.json(
        { error: "This comparison belongs to another session. Start a fresh comparison." },
        { status: 403 },
      );
    }
    const ownerCookie = ownership.cookie;
    const respond = (response: Response): Response => {
      if (ownerCookie) response.headers.append("Set-Cookie", ownerCookie);
      return response;
    };
    // Normalise once: every message carries a parts array from here on, so the
    // text reads below cannot throw on a part-less message. Client-supplied system
    // messages are dropped: only the server speaks as system, or a caller could steer
    // the model around the intake gate and grounding instructions entirely.
    const messages = (body.messages ?? [])
      .filter((message) => message.role !== "system")
      .map((message) => ({
        ...message,
        parts: message.parts ?? [],
      })) as unknown as UIMessage[];

    // Gemini retires model IDs for new API keys without notice (2.5 Flash now 404s for
    // keys created after the cut-over), so the ID is overridable from the environment and
    // the selector retires a dead stage in favour of the next one (see model-fallback.ts):
    // Gemini primary, Gemini fallback, then Flovia when configured.
    const stage = models.current();

    // A turn that has not supplied a required detail must not be priced with an
    // invented one. Read the person's own words, then close the tools for the
    // first step so the model has to ask instead of calling a search.
    const userTexts = messages
      .filter((message) => message.role === "user")
      .map((message) =>
        message.parts.map((part) => (part.type === "text" ? part.text : "")).join(" "),
      );
    const last = messages.at(-1);
    const rawRequest =
      last?.role === "user"
        ? (last.metadata as { gpRequest?: unknown } | undefined)?.gpRequest
        : undefined;
    const rerun = gpRequestSchema.safeParse(rawRequest);
    const source = messages.at(-2);
    const recorded =
      rawRequest !== undefined &&
      rerun.success &&
      source?.role === "assistant" &&
      source.id === rerun.data.source
        ? await waitForTurn(source.id)
        : null;
    const availablePair = recorded
      ? resolveGpPair(
          recorded.rows.flatMap((row) =>
            row.category === "medical" ? [{ ...row, category: "medical" as const }] : [],
          ),
          rerun.success ? { firstId: rerun.data.ids[0], secondId: rerun.data.ids[1] } : {},
        )
      : null;
    const pairEligible =
      availablePair?.ok === true &&
      gpPairCohort(availablePair.pair[0], availablePair.pair[1]) === "known_base_reversal";
    const adaptiveGp = pairEligible && gpPilotEnabled(body.id, undefined, "known_base_reversal");
    let verifiedArgs = null;
    if (rawRequest !== undefined) {
      if (!adaptiveGp || !rerun.success) {
        recordRerun(body.id, rerun.success ? rerun.data : undefined, "rejected-unavailable");
        return respond(
          Response.json(
            { error: "This adjustment is unavailable. Start a fresh comparison." },
            { status: 409 },
          ),
        );
      }
      verifiedArgs = verifiedAnnualRequest(body.id, rerun.data, recorded, source?.parts ?? []);
      if (!last || last.id !== rerun.data.requestId) verifiedArgs = null;
      const claimed = verifiedArgs ? claimAnnualRevision(body.id, rerun.data) : false;
      if (!claimed) verifiedArgs = null;
      if (!verifiedArgs) {
        recordRerun(body.id, rerun.data, "rejected-unverified");
        return respond(
          Response.json(
            {
              error:
                "The original plans or inputs could not be verified. Run the original comparison again.",
            },
            { status: 409 },
          ),
        );
      }
      recordRerun(body.id, rerun.data, "verified");
    }
    const latestUserText = userTexts[userTexts.length - 1] ?? "";
    const plan = verifiedArgs ? null : comparisonPlan(userTexts);
    const correction = verifiedArgs || plan ? null : correctedIntent(userTexts);
    const validated = Boolean(plan || correction);
    const evidenceText = userTexts.join("\n");
    // Effective selection: a bare continuation ("make that 3 adults") names
    // no product in its own text, so the most recent earlier ask supplies
    // the tools. Pause and surface decisions must use this effective
    // selection, or a follow-up could bypass a paused category that the
    // deterministic parser (which reads the whole transcript) still prices.
    const selectedTools = ((): ReturnType<typeof toolsForText> => {
      if (verifiedArgs) return ["planMedicalYear"];
      if (plan) return plan.scope;
      if (correction) return [correction.tool];
      const latestTools = toolsForText(latestUserText);
      if (latestTools.length > 0) return latestTools;
      for (let index = userTexts.length - 2; index >= 0; index -= 1) {
        const earlier = toolsForText(userTexts[index]);
        if (earlier.length > 0) return earlier;
      }
      return latestTools;
    })();
    const missing = validated ? [] : missingRequiredDetails(latestUserText, userTexts);
    const uncollectable = requirementsForTools(selectedTools)
      .filter((requirement) => requirement.field === null)
      .map((requirement) => requirement.input);
    const unpriceable = !validated && cannotBePricedWithTools(latestUserText);
    const declined = declinedDetails(latestUserText);
    // Read the person's words before asking for anything: a value they already
    // stated (2 adults, 2 children, Gauteng) is given, never re-asked, and an
    // unstated optional input is omitted rather than invented. Earlier turns
    // count as evidence, latest statement winning, so a follow-up that changes
    // a count supersedes the first ask instead of re-asking the rest.
    const stated = mergeStatedDetails(userTexts);
    const statedText = formatStatedDetails(stated);
    // Declining the optional child-ages step still prices from the stated
    // counts; declining anything the schemas require is respected as before.
    const declinedButPriceable = declined && canPriceDespiteDecline(userTexts);
    // An explanatory question is answered in prose, never priced: closing the
    // tools keeps the model from inventing the optional inputs a price needs.
    const conceptual = isConceptualOnly(latestUserText);
    // A mixed ask naming both a supported product and a kind no tool can
    // price: the supported part still prices, the other part is refused
    // with its own card instead of a neighbouring engine.
    const mixedKindRefusal =
      !validated &&
      !unpriceable &&
      isUnregisteredKindAsk(latestUserText) &&
      selectedTools.length > 0;
    const given = statedText
      ? ` Already given in the person's words: ${statedText}. Use those exact values and never ask for them again.`
      : "";

    // Measurement only: which fields the guard had to ask for, never their values.
    if (missing.length > 0 || uncollectable.length > 0 || statedText) {
      console.info(
        `[intake] missing=${missing.join(",") || "-"} uncollectable=${uncollectable.join(",") || "-"} stated=${Object.keys(stated).join(",") || "-"}`,
      );
    }

    const beyondRange = householdBeyondPricingRange(latestUserText);
    const gate = unpriceable
      ? `\n\nTHIS TURN: no tool can answer this from the data. Do not call a tool. Emit exactly one UnavailableCard: name the gap, say what is missing, what you can still do, and the next step. Put no figures in it.${
          beyondRange
            ? " The gap here is household size: these comparisons price at most 6 adults and 10 children, so name that limit and offer pricing the household in parts."
            : ""
        }`
      : missing.length > 0
        ? `\n\nTHIS TURN: the person has not yet given ${missing.join(", ")}.${given} Do not call a tool. Emit exactly one IntakeCard with these fields: ${missing.join(", ")}. Put no figures in it.${
            uncollectable.length > 0
              ? ` If ${uncollectable.join(", ")} is not clear from the question, ask for it in one short sentence instead of guessing.`
              : ""
          }`
        : mixedKindRefusal
          ? `\n\nTHIS TURN: part of this ask names a kind no tool here can price.${given} Price only the supported parts with their own tools. For the unsupported part, say so in one sentence and use one UnavailableCard. Never price it with a neighbouring product's engine.`
          : declinedButPriceable
            ? `\n\nTHIS TURN: the person declined the optional child ages, but every required value is already stated: ${statedText}. Price from those exact values and omit childAges entirely; never invent ages.`
            : declined
              ? `\n\nTHIS TURN: the person declined to share details. Do not call a tool. Answer generally in prose. If a priced answer would need the missing details, add one UnavailableCard that says so and offers what you can still explain.`
              : conceptual
                ? `\n\nTHIS TURN: the person asked a general, explanatory question, not a priced comparison. Do not call a tool. Answer generally in prose, with no figures and no cards.`
                : statedText
                  ? `\n\nTHIS TURN: already given in the person's words: ${statedText}. Use these exact values in any tool call. Never ask for them again, and never invent a value for a detail that is not given: omit optional inputs instead of guessing.`
                  : "";

    // Kill switches and the fast path (plan 037 "Shipping safely" + Stream
    // B), decided before any model spend. A manual pause answers with the
    // gate UnavailableCard and prices nothing; a rolling-journal breach or
    // a manual builder-only flag demotes the model to builder-only; a
    // complete deterministic intent is executed by the local engines with
    // no model in the path at all. Everything else is unchanged.
    const categoryForTool = (tool: string): DeskCategory | null =>
      tool === "planMedicalYear" || tool === "simulateOutOfPocket"
        ? "medical"
        : (PRODUCTS.find((def) => def.tool === tool)?.category ?? null);
    const selectedCategories = [
      ...new Set(
        selectedTools
          .map((tool) => categoryForTool(tool))
          .filter((category): category is DeskCategory => category !== null),
      ),
    ];
    const pausedCategories = parsePausedCategories();
    const staleAtRuntime = staleCategories();
    const manualPaused =
      selectedCategories.find((category) => pausedCategories.has(category)) ?? null;
    const staleCategory =
      manualPaused === null
        ? (selectedCategories.find((category) => staleAtRuntime.has(category)) ?? null)
        : null;
    const pausedCategory = manualPaused ?? staleCategory;

    // Turns the gate has already decided (missing details, unpriceable asks)
    // emit their card deterministically server-side instead of spending a
    // model call on a fixed form whose emission varied by run. A paused or
    // stale category takes the same path, before intake asks.
    const gateCard =
      verifiedArgs && !pausedCategory
        ? null
        : gateCardFor({
            missing,
            unpriceable,
            beyondRange,
            network: networkQuestion(latestUserText),
            tools: selectedTools,
            pausedLabel: manualPaused ? CATEGORY_LABEL[manualPaused] : undefined,
            staleLabel: staleCategory ? CATEGORY_LABEL[staleCategory] : undefined,
          });

    let journalBreached = false;
    if (!pausedCategory && selectedCategories.length === 1) {
      try {
        const rolling = rollingRevertRate(await readEvents(), {
          window: parseRevertPauseWindow(),
          category: selectedCategories[0],
        });
        journalBreached = rolling.rate !== null && rolling.rate > parseRevertPauseRate();
      } catch {
        journalBreached = false;
      }
    }
    const effectivePaused = new Set<DeskCategory>([...pausedCategories, ...staleAtRuntime]);
    const surface =
      selectedCategories.length === 1
        ? modelSurfaceFor(selectedCategories[0], {
            paused: effectivePaused,
            builderOnly: parseBuilderOnlyCategories(),
            journalBreached,
          })
        : "model";
    const builderOnly = !gateCard && (surface === "builder-only" || !!verifiedArgs);
    const claimedRevision = verifiedArgs !== null;
    let claimedTurnId: string | undefined;
    const bindTurnToClaim = (messageId: unknown) => {
      if (
        typeof messageId !== "string" ||
        !rerun.success ||
        !claimedRevision ||
        claimedTurnId !== undefined
      )
        return;
      const turnId: string = messageId;
      if (bindAnnualTurn(turnId, { ...rerun.data, chatId, pair: rerun.data.ids }))
        claimedTurnId = turnId;
    };

    if (gateCard && rerun.success && claimedRevision && !claimedTurnId) {
      releaseAnnualRevision(chatId, rerun.data);
    }
    const single =
      verifiedArgs && !gateCard
        ? { tool: "planMedicalYear" as const, category: "medical" as const, args: verifiedArgs }
        : !gateCard &&
            surface !== "paused" &&
            !plan &&
            !conceptual &&
            !(declined && !declinedButPriceable) &&
            !mixedKindRefusal
          ? (correction ?? parseIntent(userTexts))
          : null;
    const intent = gateCard ? null : (plan?.calls ?? (single ? [single] : null));

    // Either model key can answer a model turn: Google normally, Flovia
    // when it is the only key configured or after retirement. Gate and
    // deterministic turns need no key and are never blocked by its absence.
    if (!gateCard && !intent && !googleApiKey() && !floviaConfigFromEnv().enabled) {
      if (rerun.success && claimedRevision && !claimedTurnId) {
        releaseAnnualRevision(chatId, rerun.data);
      }
      return respond(
        Response.json(
          {
            error:
              "Comparisons need a model key on the server (GOOGLE_GENERATIVE_AI_API_KEY or FLOVIA_API_KEY).",
          },
          { status: 503 },
        ),
      );
    }
    // Spend guardrail (brainstorm improvement 8): count provider-backed
    // model turns before the call. Gate and deterministic turns above cost
    // nothing and must keep working when the cap is reached.
    if (!gateCard && !intent) {
      const spend = readSpend();
      if (spend.blocked) {
        return respond(
          Response.json(
            {
              error:
                "The desk has reached its model limit for now. Complete comparisons still work from the rate tables; try again after the limit resets.",
              code: "model_spend_limited",
              window: spend.window,
            },
            { status: 429, headers: { "Retry-After": "3600" } },
          ),
        );
      }
      if (!tryReserveModelTurn()) {
        return respond(
          Response.json(
            {
              error:
                "The desk has reached its model limit for now. Complete comparisons still work from the rate tables; try again after the limit resets.",
              code: "model_spend_limited",
              window: "day",
            },
            { status: 429, headers: { "Retry-After": "3600" } },
          ),
        );
      }
    }
    const model = gateCard
      ? createGateCardModel(gateCard)
      : intent
        ? createDeterministicToolModel(intent)
        : makeModel(stage);
    const turnPath = gateCard ? "gate" : intent ? "deterministic" : "model";
    if (intent || builderOnly || pausedCategory) {
      console.info(
        `[fast-path] path=${turnPath} tool=${intent?.map((call) => call.tool).join(",") ?? "-"} surface=${surface} breached=${journalBreached}`,
      );
    }
    const gateText =
      builderOnly && !intent && !gateCard
        ? `${gate}\n\nTHIS TURN: builder-only mode. Call the tools with the values already given; priced cards are built from tool results deterministically and no model-composed spec is used.`
        : gate;

    let modelMessages;
    try {
      modelMessages = await convertToModelMessages(messages);
    } catch {
      if (rerun.success && claimedRevision && !claimedTurnId)
        releaseAnnualRevision(chatId, rerun.data);
      return respond(Response.json({ error: "Malformed comparison request." }, { status: 400 }));
    }

    const noteRetired = (error: unknown) => {
      if (models.noteError(error, stage)) {
        logServerEvent({
          level: "error",
          route: "/api/generate-ui",
          code: "model_stage_retired",
          errorName: safeErrorName(error),
        });
      }
    };

    // A definition needs neither the component vocabulary nor a pricing loop.
    // Keep mixed, declined and intake turns on their existing gated paths.
    const explainOnly =
      conceptual &&
      !intent &&
      !gateCard &&
      !unpriceable &&
      !missing.length &&
      !mixedKindRefusal &&
      !declined;
    const result = streamText({
      model,
      ...routingOptions(stage, explainOnly ? "explanation" : "routing"),
      // The journal must finish even when a tab disconnects. Bound the entire
      // tool loop independently and reserve time for recording the outcome.
      timeout: Math.max(1, generationBudgetMs - (Date.now() - requestStartedAt)),
      system: explainOnly
        ? `You are QuoteDesk, a South African comparison assistant. Only explain medical aid, insurance and borrowing concepts. Use the user's language and plain words.
For a hospital network, explain that a plan lists hospitals for certain benefits. Network membership alone never guarantees the whole bill is paid. Check the specific benefit and authorisation rules. Do not say out-of-network care always costs extra.
For co-payments and excesses, explain the member's or policyholder's share of a cost. Avoid claiming it is always fixed, due upfront or charged on every claim. Do not assume a particular plan's terms.
Answer the latest question directly in two short sentences, at most 55 words. For a contrast, explain both terms. Say who pays or what changes, then give one practical detail to check. Do not assume the rest is covered. Never invent figures or terms, recommend a provider, verify a network, give personalised advice or ask for personal information. If unsure, say what to confirm and with whom. No markup, directives or tool calls.${gate}`
        : withReplyBlocksPrompt(`${SYSTEM_RULES}\n\n${uiCatalog.prompt()}${gateText}`, "standard"),
      messages: modelMessages,
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      tools,
      // Keep a single credit task from drifting into unrelated insurance
      // searches. Mixed requests and medical simulations need multiple tools.
      activeTools: explainOnly
        ? []
        : !intent &&
            !gateCard &&
            selectedTools.length === 1 &&
            categoryForTool(selectedTools[0]) === "credit"
          ? selectedTools
          : undefined,
      onError: ({ error }) => noteRetired(error),
      stopWhen: stepCountIs(explainOnly ? 1 : 8),
      prepareStep:
        !intent &&
        (missing.length > 0 || unpriceable || conceptual || (declined && !declinedButPriceable))
          ? ({ stepNumber }) => (stepNumber === 0 ? { toolChoice: "none" as const } : {})
          : undefined,
    });

    // Tap the full stream for retirement: onError sees errors the SDK
    // processes itself, but a provider stream that errors at its start
    // throws through fullStream without onError ever firing, and a
    // model-gone error there must still retire the stage for the retry.
    // Error parts (the other provider shape) retire here too; a second
    // observation of the same error is a no-op (stage already moved on).
    const tapped = (async function* () {
      try {
        for await (const part of result.fullStream) {
          if (part.type === "error") noteRetired(part.error);
          yield part;
        }
      } catch (error) {
        noteRetired(error);
        throw error;
      }
    })();
    const tappedIterator = tapped[Symbol.asyncIterator]();
    type TappedPart = Exclude<Awaited<ReturnType<typeof tapped.next>>["value"], undefined>;
    const tappedStream = new ReadableStream<TappedPart>({
      async pull(controller) {
        try {
          const next = await tappedIterator.next();
          if (next.done) controller.close();
          else controller.enqueue(next.value);
        } catch (error) {
          controller.error(error);
        }
      },
      async cancel(reason) {
        await tappedIterator.return?.(reason);
      },
    });

    // The id is minted here so the journal, the browser and the decision endpoint all name
    // the same turn. Without it the client invents its own id and no lock can be checked.
    const uiStream = toUIMessageStream({
      // Same part stream, re-chunked through the tap above; the cast only
      // bridges the AsyncIterableStream wrapper type.
      stream: tappedStream as unknown as typeof result.fullStream,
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
      redact: [...incomeRedactions(evidenceText), ...dobRedactions(evidenceText)],
      category:
        selectedCategories.length === 1 ? selectedCategories[0] : (single?.category ?? undefined),
      path: turnPath,
      builderOnly,
      startedAtMs: requestStartedAt,
      network: networkQuestion(latestUserText),
    }).catch((error: unknown) => {
      logServerEvent({
        level: "error",
        route: "/api/generate-ui",
        code: "run_journal_unavailable",
        errorName: safeErrorName(error),
        durationMs: Date.now() - requestStartedAt,
      });
      return null;
    });

    const policy = {
      builderOnly,
      adaptiveGp: adaptiveGp && !!journal,
      ...(rerun.success && !gateCard ? { rerun: rerun.data } : {}),
    };
    const rendered = pipeJsonRender(uiStream).pipeThrough(
      new TransformStream({
        transform(chunk, controller) {
          controller.enqueue(chunk);
          if (chunk.type === "start" && typeof chunk.messageId === "string")
            bindTurnToClaim(String(chunk.messageId));
          if (chunk.type === "start" && (policy.builderOnly || policy.adaptiveGp)) {
            controller.enqueue({ type: "data-view-policy", data: policy });
          }
        },
      }),
    );
    if (!journal) {
      if (rerun.success && claimedRevision && !claimedTurnId)
        releaseAnnualRevision(chatId, rerun.data);
      return respond(createUIMessageStreamResponse({ stream: rendered }));
    }

    const [toBrowser, toJournal] = rendered.tee();
    const recording = journalRun(journal, toJournal as ReadableStream<RunChunk>);
    scheduleAfter(async () => {
      try {
        await recording;
      } catch (error) {
        if (rerun.success && claimedRevision && !claimedTurnId)
          releaseAnnualRevision(chatId, rerun.data);
        logServerEvent({
          level: "error",
          route: "/api/generate-ui",
          code: "run_journal_failed",
          errorName: safeErrorName(error),
          durationMs: Date.now() - requestStartedAt,
        });
      }
    });

    return respond(createUIMessageStreamResponse({ stream: toBrowser }));
  };
}

export const POST = createGenerateHandler();
