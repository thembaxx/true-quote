import { randomBytes } from "node:crypto";
import { store } from "./db";

/**
 * Chat ownership binding. Chat ids travel through URLs and sharing payloads,
 * so the server also binds each live chat to an opaque HttpOnly cookie: the
 * first writer (the browser that starts the comparison) claims the id, and
 * every later live write or read for that id must present the same cookie.
 *
 * Stateless share and partner projections carry the chat id by design and
 * never pass through these checks. A chat with no owner row is a legacy or
 * directly seeded journal, left readable as before; every fresh chat claims
 * an owner before any turn is recorded.
 */
const OWNER_COOKIE = "qd_owner";
const TOKEN = /^[A-Za-z0-9_-]{16,128}$/;
const MAX_AGE_SECONDS = 365 * 24 * 60 * 60;

function validToken(value: string | null): string | null {
  if (!value) return null;
  return TOKEN.test(value) ? value : null;
}

/** Reads the ownership token from the request's Cookie header. */
export function ownerTokenFrom(request: Request): string | null {
  const header = request.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const equals = part.indexOf("=");
    if (equals === -1) continue;
    if (part.slice(0, equals).trim() !== OWNER_COOKIE) continue;
    let value = part.slice(equals + 1).trim();
    try {
      value = decodeURIComponent(value);
    } catch {
      return null;
    }
    return validToken(value);
  }
  return null;
}

/** Serialises the ownership cookie. `Secure` is added in production. */
export function ownerCookieHeader(token: string): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${OWNER_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${MAX_AGE_SECONDS}${secure}`;
}

/**
 * First-writer claim in one write transaction. Returns `{ok:false}` when the
 * chat already belongs to a different token; a new claim with no existing
 * cookie also returns the Set-Cookie header to install it.
 */
export function claimChatOwner(
  chatId: string,
  offeredToken: string | null,
): { ok: boolean; cookie?: string } {
  const offered = validToken(offeredToken);
  const candidate = offered ?? randomBytes(24).toString("base64url");
  const db = store();
  const at = Date.now();
  db.exec("BEGIN IMMEDIATE");
  try {
    const inserted = db
      .prepare("INSERT OR IGNORE INTO chat_owners (chat_id, owner, at) VALUES (?, ?, ?)")
      .run(chatId, candidate, at);
    const row = db.prepare("SELECT owner FROM chat_owners WHERE chat_id = ?").get(chatId) as
      | { owner: string }
      | undefined;
    const owner = row?.owner;
    const ok = owner === candidate;
    if (ok) {
      db.prepare("UPDATE chat_owners SET at = ? WHERE chat_id = ? AND owner = ?").run(
        at,
        chatId,
        candidate,
      );
    }
    db.exec("COMMIT");
    if (!ok) return { ok: false };
    const created = Number(inserted.changes ?? 0) === 1;
    return {
      ok: true,
      ...(created && offered === null ? { cookie: ownerCookieHeader(candidate) } : {}),
    };
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

/**
 * True when the chat is unowned (legacy/direct fixture) or the presented token
 * matches the recorded owner. Callers deny on false without leaking whether
 * the chat exists.
 */
export function ownerMatches(chatId: string, token: string | null): boolean {
  const row = store().prepare("SELECT owner FROM chat_owners WHERE chat_id = ?").get(chatId) as
    | { owner: string }
    | undefined;
  if (!row) return true;
  return token !== null && row.owner === token;
}
