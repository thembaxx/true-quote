/**
 * Model selection with a retirement path.
 *
 * Google retires model IDs without notice (see README), so the configured
 * primary is not trusted forever: when a stream fails because the model
 * itself is gone, the primary is retired for the life of the process and
 * subsequent requests — including the caller's retry of the failed turn —
 * use the next stage. The failed turn itself still surfaces its error; there
 * is no silent mid-stream switch, because output already absorbed into a
 * journal cannot be un-sent. Other failures (quota, network, auth) never
 * retire a model: they are not evidence the ID is dead.
 *
 * The stages are the two Gemini models, then Flovia when it is configured
 * (`FLOVIA_STAGE`, resolved by the route to the Flovia language model in
 * `flovia-model.ts`). With no Flovia key the chain ends at the Gemini
 * fallback, exactly as before. A deployment with a Flovia key but no Google
 * key starts at Flovia: it is the only model that can answer.
 */

/** The selector stage the route resolves to the Flovia fallback model. */
export const FLOVIA_STAGE = "flovia";
export const DEFAULT_PRIMARY_MODEL = "gemini-3.5-flash-lite";
export const DEFAULT_FALLBACK_MODEL = "gemini-3.5-flash";

/** Keep raw routing diagnostics and the live tool loop on the same settings.
 * Give Flash Lite time to check required inputs before choosing a tool.
 * Other providers and model versions retain their defaults.
 */
export function routingOptions(modelId: string, mode: "routing" | "explanation" = "routing") {
  if (modelId !== DEFAULT_PRIMARY_MODEL) return {};
  return {
    temperature: 0,
    providerOptions: {
      google: { thinkingConfig: { thinkingLevel: mode === "explanation" ? "low" : "medium" } },
    },
  };
}

/** The env pair, trimmed, with the defaults above. */
export function modelIdsFromEnv(env: NodeJS.ProcessEnv = process.env): {
  primary: string;
  fallback: string;
} {
  return {
    primary: env.GEMINI_MODEL?.trim() || DEFAULT_PRIMARY_MODEL,
    fallback: env.GEMINI_FALLBACK_MODEL?.trim() || DEFAULT_FALLBACK_MODEL,
  };
}

function errorText(error: unknown): { name: string; message: string; statusCode: number | null } {
  const names: string[] = [];
  const parts: string[] = [];
  let statusCode: number | null = null;
  // Providers wrap the decisive text: an APICallError keeps the provider's
  // "models/x is not found" body on response.body under a generic top-level
  // message, and stream machinery rethrows with the original as `cause`.
  // Walk the chain (bounded) gathering names, messages, any nested
  // response/data body text, and the first numeric status seen, so the
  // gone-model check sees the same words however the error was wrapped.
  const visit = (value: unknown, depth: number): void => {
    if (value === null || value === undefined || depth > 4) return;
    if (typeof value === "string") {
      parts.push(value);
      return;
    }
    if (typeof value !== "object") return;
    const record = value as Record<string, unknown>;
    if (typeof record.name === "string") names.push(record.name);
    if (typeof record.message === "string") parts.push(record.message);
    if (typeof record.statusCode === "number" && statusCode === null) {
      statusCode = record.statusCode;
    }
    const response = record.response as Record<string, unknown> | undefined;
    if (response && typeof response === "object") {
      if (typeof response.status === "number" && statusCode === null) statusCode = response.status;
      if (typeof response.body === "string") parts.push(response.body);
      else if (response.body && typeof response.body === "object") {
        parts.push(JSON.stringify(response.body));
      }
    }
    const data = record.data as Record<string, unknown> | undefined;
    if (data && typeof data === "object" && typeof data.message === "string") {
      parts.push(data.message);
    }
    if ("cause" in record) visit(record.cause, depth + 1);
  };
  visit(error, 0);
  return { name: names.join(" "), message: parts.join(" "), statusCode };
}

/** True only when the failure says the model ID itself is gone, not the call. */
export function isModelUnavailableError(error: unknown): boolean {
  const { name, message, statusCode } = errorText(error);
  if (/NoSuchModel|UnsupportedModel/.test(name)) return true;
  const lower = message.toLowerCase();
  const modelNamed = lower.includes("model");
  const gone =
    lower.includes("not found") ||
    lower.includes("does not exist") ||
    lower.includes("not supported") ||
    lower.includes("no longer available");
  if (modelNamed && gone) return true;
  return statusCode === 404 && (modelNamed || lower.includes("models/"));
}

export interface ModelSelector {
  /** The stage the next request should use: a Gemini model ID, or `FLOVIA_STAGE`. */
  current(): string;
  /**
   * Records a stream error against the stage that produced it. Returns true
   * when that stage was retired by this call and the next stage takes over
   * from the next request. A stale error from an already-retired stage (two
   * in-flight streams failing together) retires nothing further.
   */
  noteError(error: unknown, stage?: string): boolean;
}

export interface ModelSelectorOptions {
  /** Append the Flovia stage after the Gemini fallback. */
  flovia?: boolean;
  /** Serve Flovia from the first request (a Flovia-only deployment). */
  startWithFlovia?: boolean;
}

/**
 * The stage chain, each stage once: the Gemini primary, its fallback, then
 * Flovia when configured. A model-unavailable error retires the current
 * stage for the life of the process; the last stage is terminal.
 */
export function createModelSelector(
  primary: string,
  fallback: string,
  options: ModelSelectorOptions = {},
): ModelSelector {
  const stages = [
    ...new Set(
      options.flovia && options.startWithFlovia
        ? [FLOVIA_STAGE]
        : [primary, fallback, ...(options.flovia ? [FLOVIA_STAGE] : [])],
    ),
  ];
  let index = 0;
  return {
    current(): string {
      return stages[index];
    },
    noteError(error: unknown, stage?: string): boolean {
      if (stage !== undefined && stage !== stages[index]) return false;
      if (index >= stages.length - 1 || !isModelUnavailableError(error)) return false;
      index += 1;
      return true;
    },
  };
}
