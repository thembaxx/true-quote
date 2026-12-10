import { createHash } from "node:crypto";

/**
 * Flovia as the model of last resort, behind the Gemini models.
 *
 * Flovia's OpenAI generation is a single-text Responses-style call over HTTP
 * (`POST /openai/v1/responses`), not a native tool-calling chat API: the
 * request carries one text `input`, optional `instructions`, and no `tools`
 * field. `flovia-model.ts` emulates the AI SDK tool loop on top of it. This
 * file is only the transport: config from the env, one generation call, and
 * the reply parsed back to text. It sends nothing unless `FLOVIA_API_KEY`
 * holds a Flovia key (`flv_…`); the prefix check keeps some other provider's
 * key from being shipped to Flovia by a misconfigured env.
 *
 * Idempotency is Flovia's, not ours: every generation carries a
 * `Flovia-Operation-Id` derived from the exact request, so resending the same
 * request (an SDK retry, a caller retrying a failed turn) replays the saved
 * answer instead of charging twice. A *changed* request is a new operation.
 */

export const FLOVIA_RESPONSES_URL = "https://api.flovia.dev/openai/v1/responses";

/** Models Flovia's OpenAI generation currently offers; `FLOVIA_MODEL` picks one. */
export const FLOVIA_MODELS = [
  "gpt-6-luna",
  "gpt-6.1-terra",
  "gpt-6.2-sol",
  "gpt-6.2-astra",
] as const;
export type FloviaModelId = (typeof FLOVIA_MODELS)[number];
export const DEFAULT_FLOVIA_MODEL: FloviaModelId = "gpt-6-luna";

export const DEFAULT_FLOVIA_TIMEOUT_MS = 45_000;
export const MAX_FLOVIA_TIMEOUT_MS = 120_000;

/** The `gpt-6.2-*` models refuse reasoning effort `none`; the others accept it. */
const REFUSES_REASONING_NONE = new Set<string>(["gpt-6.2-sol", "gpt-6.2-astra"]);

export interface FloviaConfig {
  enabled: boolean;
  apiKey: string | null;
  model: FloviaModelId;
  timeoutMs: number;
}

type FetchFn = (url: string, init: RequestInit) => Promise<Response>;
export type FloviaFetch = FetchFn;

function parseTimeoutMs(value: string | undefined): number {
  const parsed = Number.parseInt(value ?? "", 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return DEFAULT_FLOVIA_TIMEOUT_MS;
  return Math.min(parsed, MAX_FLOVIA_TIMEOUT_MS);
}

/**
 * The env, trimmed and validated, with the defaults above. Only the three
 * Flovia keys are read; the loose record type keeps callers (and tests
 * passing partial envs) out of `ProcessEnv`'s required-key augmentation.
 */
export function floviaConfigFromEnv(
  env: Record<string, string | undefined> = process.env,
): FloviaConfig {
  const key = env.FLOVIA_API_KEY?.trim() ?? "";
  // Flovia keys start `flv_`. Anything else is some other provider's secret
  // and must not be sent to Flovia, so the fallback simply stays off.
  const enabled = /^flv_\S+$/.test(key);
  const requested = env.FLOVIA_MODEL?.trim() ?? "";
  const model = (FLOVIA_MODELS as readonly string[]).includes(requested)
    ? (requested as FloviaModelId)
    : DEFAULT_FLOVIA_MODEL;
  return {
    enabled,
    apiKey: enabled ? key : null,
    model,
    timeoutMs: parseTimeoutMs(env.FLOVIA_TIMEOUT_MS),
  };
}

/**
 * The stable operation id for one exact request. Same request, same id:
 * Flovia replays the saved generation for free. `attempt` only advances after
 * a completed reply proved unusable, which is the one case where a fresh
 * generation (a new id) is worth its cost.
 */
export function floviaOperationId(seed: string, attempt = 0): string {
  const hash = createHash("sha256").update(seed).digest("hex").slice(0, 40);
  return `tq-${attempt}-${hash}`;
}

const OPERATION_ID_PATTERN = /^[A-Za-z0-9_.:-]{8,128}$/;

export class FloviaError extends Error {
  readonly status: number | null;
  /** Flovia's shared/generation code, e.g. `insufficient_credits`. */
  readonly code: string;
  /** Whether the generation ran: `no` nothing was sent, `yes` it ran, `unknown` may have run. */
  readonly executed: "yes" | "no" | "unknown";

  constructor(
    message: string,
    opts: { status?: number | null; code?: string; executed?: "yes" | "no" | "unknown" } = {},
  ) {
    super(message);
    this.name = "FloviaError";
    this.status = opts.status ?? null;
    this.code = opts.code ?? "flovia_error";
    this.executed = opts.executed ?? "no";
  }
}

export interface FloviaGeneration {
  text: string;
  status: string;
  incomplete: boolean;
  responseId: string | null;
  generationId: string | null;
  usage: { inputTokens: number | null; outputTokens: number | null };
}

export interface FloviaGenerateArgs {
  config: FloviaConfig;
  instructions?: string;
  input: string;
  operationId: string;
  maxOutputTokens?: number;
  /** Ask Flovia for a JSON object reply (`text.format: json_object`). */
  jsonObject?: boolean;
  signal?: AbortSignal;
  fetchFn?: FetchFn;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Every `output_text` part across the output items, in order. */
function responseText(body: unknown): string {
  if (!isRecord(body) || !Array.isArray(body.output)) return "";
  const parts: string[] = [];
  for (const item of body.output) {
    if (!isRecord(item)) continue;
    if (item.type === "output_text" && typeof item.text === "string") parts.push(item.text);
    if (!Array.isArray(item.content)) continue;
    for (const part of item.content) {
      if (isRecord(part) && part.type === "output_text" && typeof part.text === "string") {
        parts.push(part.text);
      }
    }
  }
  return parts.join("");
}

function httpError(status: number, body: unknown): FloviaError {
  const error = isRecord(body) && isRecord(body.error) ? body.error : {};
  const code = typeof error.code === "string" ? error.code : `http_${status}`;
  const message =
    typeof error.message === "string" && error.message
      ? error.message
      : `Flovia generation failed with HTTP ${status}.`;
  const executed =
    code === "generation_unknown" || code === "upstream_unknown" || code === "operation_retired"
      ? "unknown"
      : code.startsWith("answer_")
        ? "yes"
        : "no";
  return new FloviaError(`Flovia generation refused (${code}): ${message}`, {
    status,
    code,
    executed,
  });
}

export async function generateFloviaText(args: FloviaGenerateArgs): Promise<FloviaGeneration> {
  const { config } = args;
  if (!config.enabled || !config.apiKey) {
    throw new FloviaError("Flovia fallback is not configured (FLOVIA_API_KEY).", {
      code: "not_configured",
    });
  }
  if (!OPERATION_ID_PATTERN.test(args.operationId)) {
    throw new FloviaError("Flovia operation id is invalid.", { code: "invalid_operation_id" });
  }

  const body: Record<string, unknown> = {
    model: config.model,
    input: args.input,
  };
  if (args.instructions?.trim()) body.instructions = args.instructions;
  const wanted = args.maxOutputTokens ?? 8000;
  body.max_output_tokens = Math.min(Math.max(Math.trunc(wanted), 16), 8000);
  // `gpt-6.2-*` refuse effort `none`, so for them reasoning is left unset
  // (Flovia then sends its own default). The rest are pinned to none: the
  // cheapest, fastest setting, and this route never asked for reasoning.
  if (!REFUSES_REASONING_NONE.has(config.model)) body.reasoning = { effort: "none" };
  if (args.jsonObject) body.text = { format: { type: "json_object" } };

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, config.timeoutMs);
  const onCallerAbort = (): void => controller.abort();
  args.signal?.addEventListener("abort", onCallerAbort, { once: true });

  let response: Response;
  let parsed: unknown;
  try {
    response = await (args.fetchFn ?? fetch)(FLOVIA_RESPONSES_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json",
        "Flovia-Operation-Id": args.operationId,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    // The body is read under the same timeout and caller abort as the request itself: a
    // provider that sends headers then stalls must not hold the step (and its unbounded
    // buffering) forever.
    parsed = await response.json().catch(() => null);
    if (timedOut) {
      throw new FloviaError(
        `Flovia generation timed out after ${config.timeoutMs}ms (operation ${args.operationId}); it may still have run.`,
        { code: "timeout", executed: "unknown" },
      );
    }
    if (args.signal?.aborted) {
      throw new FloviaError(`Flovia generation aborted (operation ${args.operationId}).`, {
        code: "aborted",
        executed: "unknown",
      });
    }
  } catch (error) {
    if (error instanceof FloviaError) throw error;
    if (timedOut) {
      throw new FloviaError(
        `Flovia generation timed out after ${config.timeoutMs}ms (operation ${args.operationId}); it may still have run.`,
        { code: "timeout", executed: "unknown" },
      );
    }
    if (args.signal?.aborted || controller.signal.aborted) {
      throw new FloviaError(`Flovia generation aborted (operation ${args.operationId}).`, {
        code: "aborted",
        executed: "unknown",
      });
    }
    throw new FloviaError(
      `Flovia generation could not be sent (operation ${args.operationId}): ${String(
        error instanceof Error ? error.message : error,
      ).slice(0, 200)}`,
      { code: "network_error", executed: "unknown" },
    );
  } finally {
    clearTimeout(timer);
    args.signal?.removeEventListener("abort", onCallerAbort);
  }

  if (!response.ok) throw httpError(response.status, parsed);

  const status =
    isRecord(parsed) && typeof parsed.status === "string" ? parsed.status : "completed";
  if (status === "failed") {
    const error = isRecord(parsed) && isRecord(parsed.error) ? parsed.error : {};
    const code = typeof error.code === "string" ? error.code : "generation_failed";
    const message =
      typeof error.message === "string" && error.message
        ? error.message
        : "Flovia generation failed.";
    throw new FloviaError(`Flovia generation failed (${code}): ${message}`, {
      status: response.status,
      code,
      executed: "yes",
    });
  }

  const usage = isRecord(parsed) && isRecord(parsed.usage) ? parsed.usage : {};
  return {
    text: responseText(parsed),
    status,
    incomplete: status === "incomplete",
    responseId: isRecord(parsed) && typeof parsed.id === "string" ? parsed.id : null,
    generationId: response.headers.get("Flovia-Generation-Id"),
    usage: {
      inputTokens: typeof usage.input_tokens === "number" ? usage.input_tokens : null,
      outputTokens: typeof usage.output_tokens === "number" ? usage.output_tokens : null,
    },
  };
}
