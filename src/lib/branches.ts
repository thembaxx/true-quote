import type { UIMessage } from "ai";
import { PROFILE_SESSION_KEY } from "./profile";
import type { TurnSummary } from "./turn-summary";

export const BRANCHES = "truequote.branches";
const ACTIVE = "truequote.chat";
const draft = "truequote.composer";
const extra = (id: string) => "truequote.branch." + id + ".";
const transcript = (id: string) => "truequote.messages." + id;

export interface Branch {
  id: string;
  name: string;
  parent?: string;
  turn?: number;
  origins: Record<string, string>;
  summary?: TurnSummary;
}
export function readBranches(chatId: string): Branch[] {
  try {
    const rows: Branch[] = JSON.parse(sessionStorage.getItem(BRANCHES) ?? "[]");
    if (
      Array.isArray(rows) &&
      rows.some((b) => b.id === chatId) &&
      rows.every((b) => typeof b.name === "string" && typeof b.id === "string" && b.origins)
    )
      return rows;
  } catch {
    /* Storage may be unavailable. */
  }
  return [{ id: chatId, name: "Original", origins: {} }];
}

export function rememberProfile(chatId: string, turn: string) {
  try {
    const key = extra(chatId) + "profile." + turn;
    if (sessionStorage.getItem(key) === null)
      sessionStorage.setItem(key, sessionStorage.getItem(PROFILE_SESSION_KEY) ?? "{}");
  } catch {
    /* Older turns can still use the values in their messages. */
  }
}

// Keep the current chat intact if a browser refuses a write partway through a fork.
function commit(changes: Map<string, string | null>) {
  const previous = new Map<string, string | null>();
  try {
    for (const [key, value] of changes) {
      previous.set(key, sessionStorage.getItem(key));
      if (value === null) sessionStorage.removeItem(key);
      else sessionStorage.setItem(key, value);
    }
  } catch (error) {
    for (const [key, value] of [...previous].reverse()) {
      if (value === null) sessionStorage.removeItem(key);
      else if (sessionStorage.getItem(key) !== value) sessionStorage.setItem(key, value);
    }
    throw error;
  }
}

export function switchBranch(
  chatId: string,
  target: string,
  summary: TurnSummary | null,
  fork?: { after: string; name: string },
) {
  const branches = readBranches(chatId);
  const current = branches.find((b) => b.id === chatId)!;
  current.summary = summary ?? undefined;
  const changes = new Map<string, string | null>();
  const saved = (key: string) => sessionStorage.getItem(key);
  const prefix = extra(chatId),
    next = extra(target);
  const source: UIMessage[] = JSON.parse(saved(transcript(chatId)) ?? "[]");
  if (!source.length || target === chatId) throw Error("No saved conversation");
  const activeKeys = [PROFILE_SESSION_KEY, draft];
  for (let i = 0; i < sessionStorage.length; i++) {
    const key = sessionStorage.key(i);
    if (key?.startsWith("truequote.whatif.") || key?.startsWith("truequote.lock."))
      activeKeys.push(key);
  }
  for (const key of activeKeys) {
    changes.set(prefix + "active." + key, saved(key));
    changes.set(key, null);
  }
  if (fork) {
    const index = source.findIndex((m) => m.id === fork.after && m.role === "assistant");
    if (index < 0 || saved(transcript(target)) !== null) throw Error("Invalid fork");
    const history = source.slice(0, index + 1);
    const origins: Record<string, string> = {};
    for (const m of history) {
      if (m.role !== "assistant") continue;
      origins[m.id] = current.origins[m.id] ?? chatId;
      const key = "truequote.intake." + chatId + "." + m.id;
      // An earlier intake was answered later in the original. At the fork it is still open.
      if (saved(key) && (m.id !== fork.after || index === source.length - 1))
        changes.set("truequote.intake." + target + "." + m.id, saved(key));
      const scenarios = saved("truequote.gp." + chatId + "." + m.id);
      if (scenarios) changes.set("truequote.gp." + target + "." + m.id, scenarios);
      const snapshot = "profile." + m.id;
      changes.set(next + snapshot, saved(prefix + snapshot) ?? "{}");
    }
    const latest = index === source.length - 1;
    changes.set(
      PROFILE_SESSION_KEY,
      latest ? saved(PROFILE_SESSION_KEY) : saved(prefix + "profile." + fork.after),
    );
    changes.set(transcript(target), JSON.stringify(history));
    branches.push({
      id: target,
      name: fork.name,
      parent: chatId,
      turn: Object.keys(origins).length,
      origins,
      summary: latest ? (summary ?? undefined) : undefined,
    });
  } else {
    if (!branches.some((b) => b.id === target) || !saved(transcript(target)))
      throw Error("Missing branch");
    for (let i = 0; i < sessionStorage.length; i++) {
      const key = sessionStorage.key(i);
      if (!key?.startsWith(next + "active.")) continue;
      const valueKey = key.slice((next + "active.").length);
      if (
        valueKey === draft ||
        valueKey === PROFILE_SESSION_KEY ||
        valueKey.startsWith("truequote.whatif.") ||
        valueKey.startsWith("truequote.lock.")
      ) {
        changes.set(valueKey, saved(key));
        changes.set(key, null);
      }
    }
  }
  changes.set(BRANCHES, JSON.stringify(branches));
  changes.set(ACTIVE, target);
  commit(changes);
}
