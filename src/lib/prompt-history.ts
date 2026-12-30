/** Recent sent asks, kept on this device and clearable. */
const KEY = "truequote.composer.history";
export const PROMPT_HISTORY_LIMIT = 8;

function store(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readPromptHistory(target: Storage | null = store()): string[] {
  if (!target) return [];
  try {
    const parsed: unknown = JSON.parse(target.getItem(KEY) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
      .slice(0, PROMPT_HISTORY_LIMIT);
  } catch {
    return [];
  }
}

export function rememberPrompt(text: string, target: Storage | null = store()): string[] {
  const trimmed = text.trim();
  if (!target || !trimmed) return [];
  const next = [trimmed, ...readPromptHistory(target).filter((item) => item !== trimmed)].slice(
    0,
    PROMPT_HISTORY_LIMIT,
  );
  try {
    target.setItem(KEY, JSON.stringify(next));
  } catch {
    /* History is a convenience only. */
  }
  return next;
}

export function clearPromptHistory(target: Storage | null = store()): void {
  if (!target) return;
  try {
    target.removeItem(KEY);
  } catch {
    /* Nothing to clear. */
  }
}
