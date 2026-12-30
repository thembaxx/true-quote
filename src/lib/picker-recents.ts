const PREFIX = "truequote.picker.recent.";

function storage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** The last three chosen values for a picker field, newest first. */
export function readRecentPicker(field: string, valid: readonly string[]): string[] {
  const store = storage();
  if (!store) return [];
  try {
    const parsed: unknown = JSON.parse(store.getItem(PREFIX + field) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    const allowed = new Set(valid);
    return parsed
      .filter((item): item is string => typeof item === "string" && allowed.has(item))
      .filter((item, index, list) => list.indexOf(item) === index)
      .slice(0, 3);
  } catch {
    return [];
  }
}

export function rememberRecentPicker(field: string, value: string): void {
  const store = storage();
  if (!store) return;
  try {
    const parsed: unknown = JSON.parse(store.getItem(PREFIX + field) ?? "[]");
    const prior = Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
    const next = [value, ...prior.filter((item) => item !== value)].slice(0, 3);
    store.setItem(PREFIX + field, JSON.stringify(next));
  } catch {
    /* Storage full or blocked: recents are a convenience only. */
  }
}

export function recentPickerKey(field: string): string {
  return PREFIX + field;
}
