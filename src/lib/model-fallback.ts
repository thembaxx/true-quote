/**
 * Model selection with a retirement path.
 *
 * Google retires model IDs without notice (see README), so the configured
 * primary is not trusted forever: when a stream fails because the model
 * itself is gone, the primary is retired for the life of the process and
 * subsequent requests — including the caller's retry of the failed turn —
 * use the fallback. The failed turn itself still surfaces its error; there
 * is no silent mid-stream switch, because output already absorbed into a
 * journal cannot be un-sent. Other failures (quota, network, auth) never
 * retire a model: they are not evidence the ID is dead.
 */
export const DEFAULT_PRIMARY_MODEL = "gemini-3.5-flash-lite";
export const DEFAULT_FALLBACK_MODEL = "gemini-3.5-flash";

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
  if (error instanceof Error) {
    const status = (error as { statusCode?: unknown }).statusCode;
    return {
      name: error.name,
      message: error.message,
      statusCode: typeof status === "number" ? status : null,
    };
  }
  if (typeof error === "string") return { name: "", message: error, statusCode: null };
  if (error && typeof error === "object") {
    const record = error as { name?: unknown; message?: unknown; statusCode?: unknown };
    return {
      name: typeof record.name === "string" ? record.name : "",
      message: typeof record.message === "string" ? record.message : "",
      statusCode: typeof record.statusCode === "number" ? record.statusCode : null,
    };
  }
  return { name: "", message: "", statusCode: null };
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
  /** The model the next request should use. */
  current(): string;
  /**
   * Records a stream error against the model that produced it. Returns true
   * when the primary was retired by this call and the fallback takes over
   * from the next request.
   */
  noteError(error: unknown): boolean;
}

/** Primary until a model-unavailable error retires it, then the fallback. */
export function createModelSelector(primary: string, fallback: string): ModelSelector {
  let retired = false;
  return {
    current(): string {
      return retired ? fallback : primary;
    },
    noteError(error: unknown): boolean {
      if (retired || fallback === primary || !isModelUnavailableError(error)) return false;
      retired = true;
      return true;
    },
  };
}
