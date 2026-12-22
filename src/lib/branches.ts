import type { UIMessage } from "ai";
import { PROFILE_SESSION_KEY } from "./profile";
import type { TurnSummary } from "./turn-summary";

export const BRANCHES = "truequote.branches";
export const DESK_CHANGED = "truequote:desk";
export const TAB_ONLY = "truequote.tabOnly";
export function tabOnly() {
  try {
    return sessionStorage.getItem(TAB_ONLY) === "1";
  } catch {
    return true;
  }
}
export type BranchDirection = "fork" | "forward" | "back" | "sibling-next" | "sibling-prev";

export interface BranchTransition {
  direction: BranchDirection;
  fromId: string;
  toId: string;
  fromName: string;
  toName: string;
  at: number;
}

let pendingTransition: BranchTransition | null = null;

/** Peek the latest directional branch transition without clearing it. */
export function peekBranchTransition(): BranchTransition | null {
  return pendingTransition;
}

/** Read and consume the pending directional branch transition once per switch. */
export function consumeBranchTransition(): BranchTransition | null {
  const current = pendingTransition;
  pendingTransition = null;
  return current;
}

function resolveBranchDirection(
  branches: Branch[],
  fromId: string,
  toId: string,
  isFork: boolean,
): BranchDirection {
  if (isFork) return "fork";
  const fromBranch = branches.find((b) => b.id === fromId);
  const toBranch = branches.find((b) => b.id === toId);
  if (toBranch?.parent === fromId) return "forward";
  if (fromBranch?.parent === toId) return "back";
  if (branches[0]?.id === toId && branches[0]?.id !== fromId) return "back";
  const fromIndex = branches.findIndex((b) => b.id === fromId);
  const toIndex = branches.findIndex((b) => b.id === toId);
  if (fromIndex >= 0 && toIndex >= 0 && toIndex < fromIndex) return "sibling-prev";
  return "sibling-next";
}

export function activateDesk() {
  window.dispatchEvent(new Event(DESK_CHANGED));
}
export function rememberPosition(id: string) {
  try {
    const node = Array.from(
      document.querySelectorAll<HTMLElement>("[data-user-turn],[data-answer]"),
    ).find((n) => n.getBoundingClientRect().bottom > 64);
    if (node)
      sessionStorage.setItem(
        extra(id) + "anchor",
        JSON.stringify({ id: node.id, offset: node.getBoundingClientRect().top }),
      );
  } catch {
    /* Optional reading position. */
  }
}
export function restorePosition(id: string) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(extra(id) + "anchor") ?? "null");
    if (!saved || typeof saved.id !== "string" || !Number.isFinite(saved.offset)) return;
    const node = document.getElementById(saved.id);
    if (node?.matches("[data-user-turn],[data-answer]"))
      window.scrollBy(0, node.getBoundingClientRect().top - saved.offset);
  } catch {
    /* Ignore an outdated anchor. */
  }
}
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
  fork?: { after: string; name: string; draft?: string },
) {
  if (sessionStorage.getItem(ACTIVE) !== chatId) throw Error("Inactive session");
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
    if (fork.draft?.trim()) changes.set(draft, fork.draft.trim());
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
      for (const suffix of ["", ".trials"]) {
        const value = saved("truequote.canvas." + chatId + "." + m.id + suffix);
        if (value) changes.set("truequote.canvas." + target + "." + m.id + suffix, value);
      }
      const snapshot = "profile." + m.id;
      changes.set(next + snapshot, saved(prefix + snapshot) ?? "{}");
    }
    const latest = index === source.length - 1;
    changes.set(
      PROFILE_SESSION_KEY,
      latest ? saved(PROFILE_SESSION_KEY) : saved(prefix + "profile." + fork.after),
    );
    changes.set(next + "anchor", JSON.stringify({ id: "answer-" + fork.after, offset: 80 }));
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
  const targetBranch = branches.find((b) => b.id === target);
  changes.set(BRANCHES, JSON.stringify(branches));
  changes.set(ACTIVE, target);
  commit(changes);
  pendingTransition = {
    direction: resolveBranchDirection(branches, chatId, target, Boolean(fork)),
    fromId: chatId,
    toId: target,
    fromName: current.name,
    toName: fork?.name ?? targetBranch?.name ?? "Branch",
    at: Date.now(),
  };
  if (tabOnly()) return;
  if (fork ? !keepTree(true) : !keepTree() && archives().some((a) => a.root === branches[0].id))
    try {
      sessionStorage.setItem("truequote.archiveWarning", "1");
    } catch {
      /* Switching succeeded. */
    }
}

const prefix = "truequote.library.";
type Archive = {
  version?: number;
  title?: string;
  pinned?: boolean;
  root: string;
  active: string;
  at: number;
  name: string;
  count: number;
  entries: [string, string][];
};
export function archives(): Archive[] {
  const list: Archive[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(prefix)) continue;
      try {
        const a = JSON.parse(localStorage.getItem(key) ?? "null") as Archive;
        if (a && key === prefix + a.root && typeof a.name === "string" && Array.isArray(a.entries))
          list.push(a);
      } catch {
        /* Skip an unreadable copy. */
      }
    }
  } catch {
    /* Storage unavailable. */
  }
  return list.sort((a, b) => b.at - a.at);
}
function allowed(key: string, ids: string[]) {
  return ids.some(
    (id) =>
      key === transcript(id) ||
      key === extra(id) + "anchor" ||
      key === "truequote.canvas." + id ||
      key.startsWith("truequote.canvas." + id + ".") ||
      key.startsWith("truequote.review." + id + ".") ||
      key.startsWith("truequote.gp." + id + ".") ||
      key.startsWith("truequote.intake." + id + ".") ||
      key.startsWith(extra(id) + "profile.") ||
      key === extra(id) + "active." + PROFILE_SESSION_KEY,
  );
}
export function keepTree(create = false) {
  try {
    const active = sessionStorage.getItem(ACTIVE);
    if (!active || tabOnly()) return false;
    const branches = readBranches(active);
    const root = branches[0].id;
    const existing = localStorage.getItem(prefix + root);
    const stamp = extra(root) + "stamp";
    const seen = sessionStorage.getItem(stamp);
    if (!existing && (!create || seen)) return false;
    if (existing && ![undefined, 1].includes(JSON.parse(existing).version)) return false;
    const previous = existing ? JSON.parse(existing).at : 0;
    if (existing && String(previous) !== seen) {
      sessionStorage.setItem("truequote.archiveWarning", "1");
      return false;
    }
    const ids = branches.map((b) => b.id);
    const entries: [string, string][] = [
      [BRANCHES, JSON.stringify(branches)],
      [PROFILE_SESSION_KEY, sessionStorage.getItem(PROFILE_SESSION_KEY) ?? "{}"],
    ];
    for (let i = 0; i < sessionStorage.length; i++) {
      const key = sessionStorage.key(i);
      if (key && allowed(key, ids)) entries.push([key, sessionStorage.getItem(key)!]);
    }
    if (!entries.some(([k, v]) => k === transcript(active) && v !== "[]")) return false;
    const current = branches.find((b) => b.id === active)!;
    const name =
      current.name === "Original" && branches.length === 1
        ? entries.some(([key]) => key.startsWith("truequote.review."))
          ? "Saved decision"
          : entries.some(([key]) => key.endsWith(".trials"))
            ? "Budget scenarios"
            : "GP scenarios"
        : current.name;
    const labels = existing ? (JSON.parse(existing) as Archive) : null;
    const value: Archive = {
      version: 1,
      title: labels?.title,
      pinned: labels?.pinned,
      root,
      active,
      name,
      count: branches.length,
      at: Math.max(Date.now(), previous + 1),
      entries,
    };
    localStorage.setItem(prefix + root, JSON.stringify(value));
    sessionStorage.setItem(stamp, String(value.at));
    sessionStorage.removeItem("truequote.archiveWarning");
    return true;
  } catch {
    return false;
  }
}
export function labelArchive(a: Archive, title: string, pinned: boolean) {
  const key = prefix + a.root;
  const current = JSON.parse(localStorage.getItem(key) ?? "null") as Archive | null;
  if (!current || current.at !== a.at) throw Error("Saved comparison changed");
  const at = Math.max(Date.now(), current.at + 1);
  localStorage.setItem(
    key,
    JSON.stringify({ ...current, title: title.trim().slice(0, 64), pinned, at }),
  );
  const stamp = extra(a.root) + "stamp";
  if (sessionStorage.getItem(stamp) === String(current.at))
    sessionStorage.setItem(stamp, String(at));
}
export function removeTree(root: string) {
  localStorage.removeItem(prefix + root);
}
export function restoreTree(a: Archive) {
  if (a.version !== undefined && a.version !== 1) throw Error("Unsupported comparison version");
  if (JSON.parse(localStorage.getItem(prefix + a.root) ?? "null")?.at !== a.at)
    throw Error("Comparison changed");
  const branches = JSON.parse(a.entries.find(([k]) => k === BRANCHES)?.[1] ?? "[]") as Branch[];
  const ids = branches.map((b) => b.id);
  if (
    ids[0] !== a.root ||
    !branches.every((b) => b.origins && typeof b.name === "string") ||
    !ids.includes(a.active) ||
    !ids.every((id) => /^[A-Za-z0-9_-]{1,64}$/.test(id))
  )
    throw Error("Invalid archive");
  const changes = new Map<string, string | null>([[draft, null]]);
  // A restored snapshot replaces its own tree, including deletions from another tab.
  for (let i = 0; i < sessionStorage.length; i++) {
    const key = sessionStorage.key(i);
    if (key && allowed(key, ids)) changes.set(key, null);
  }
  changes.set("truequote.archiveWarning", null);
  for (const [key, value] of a.entries) {
    if (
      typeof value === "string" &&
      (allowed(key, ids) || key === BRANCHES || key === PROFILE_SESSION_KEY)
    )
      changes.set(key, value);
  }
  if (!changes.get(transcript(a.active))) throw Error("Missing comparison");
  for (const id of ids) {
    const history = JSON.parse(changes.get(transcript(id)) ?? "null");
    if (
      !Array.isArray(history) ||
      !history.length ||
      !history.every((m) => typeof m?.id === "string" && ["user", "assistant"].includes(m.role))
    )
      throw Error("Invalid transcript");
  }
  changes.set(extra(a.root) + "stamp", String(a.at));
  changes.set(ACTIVE, a.active);
  pendingTransition = null;
  commit(changes);
}
