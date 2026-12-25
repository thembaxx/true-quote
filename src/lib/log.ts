/**
 * Zero-PII structured server logging helper.
 * Callers pass only non-sensitive operational fields (route, event code,
 * error class name, timing). Never pass prompts, tool inputs, amounts,
 * contact details, or raw error stacks containing request data.
 */
export type LogLevel = "info" | "warn" | "error";

export interface ServerLogEntry {
  level: LogLevel;
  route: string;
  code: string;
  errorName?: string;
  durationMs?: number;
}

export function logServerEvent(entry: ServerLogEntry): void {
  const payload = JSON.stringify({
    level: entry.level,
    route: entry.route,
    code: entry.code,
    ...(entry.errorName ? { errorName: entry.errorName } : {}),
    ...(entry.durationMs !== undefined ? { durationMs: Math.round(entry.durationMs) } : {}),
  });
  if (entry.level === "error") console.error(payload);
  else if (entry.level === "warn") console.warn(payload);
  else console.info(payload);
}

/** Extract a safe error class name without message text that may echo user input. */
export function safeErrorName(error: unknown): string {
  if (error instanceof Error && error.name) return error.name;
  return "UnknownError";
}
