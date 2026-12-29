/**
 * Email breach lookup and password exposure check, built on free no-key
 * endpoints: XposedOrNot for email, LeakCheck Public as the fallback, and
 * HIBP Pwned Passwords for passwords via k-anonymity.
 *
 * Two provider quirks this module exists to absorb:
 *
 * 1. XposedOrNot answers HTTP 200 for "no breach found" (`{"Error":"Not
 *    found","email":null}`) and 200 for a malformed address alike, so status
 *    codes never tell you whether the lookup worked. The body decides.
 * 2. Rate limits are per IP and undocumented in headers: a 429 carries no
 *    `RateLimit-*` and no remaining-quota hint. XposedOrNot allows 2/sec,
 *    25/hr and 100/day per IP; LeakCheck Public allows 1 req/sec. Falling
 *    back is therefore the recovery path, not a retry loop against the same
 *    host — a retry against a tripped window just burns the other window too.
 *
 * Nothing here stores an address or a hash. The password check never leaves
 * the client's own SHA-1 prefix on the wire, so the hash is compared locally
 * against the suffixes the provider returned.
 */

/** How long to wait on one provider before treating it as down. */
export const BREACH_FETCH_TIMEOUT_MS = 8_000;

export interface BreachEntry {
  /** Breached service name, e.g. "LinkedIn". */
  name: string;
  /** Year or ISO date the breach happened, when the provider states one. */
  date?: string;
  /** Accounts exposed, when reported. */
  recordsExposed?: number;
  /** Field categories the provider says were exposed. */
  exposedData?: string[];
  /** Provider's own read on the password risk in that breach. */
  passwordRisk?: string;
}

export type BreachLookup =
  | {
      status: "breached";
      source: "xposedornot" | "leakcheck";
      breaches: BreachEntry[];
      /** True when the provider only returned names (no metadata). */
      namesOnly: boolean;
    }
  | { status: "clean"; source: "xposedornot" | "leakcheck" }
  | { status: "unavailable"; reason: string };

export interface BreachOptions {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

/** Addresses that are worth sending to a provider at all. */
export function normalizeEmailInput(raw: string): string | null {
  const trimmed = raw.trim().toLowerCase();
  if (trimmed.length === 0 || trimmed.length > 254) return null;
  // One @, a dot in the domain, no whitespace. Deliberately loose: the
  // provider is the authority on whether an address exists in its index.
  if (!/^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(trimmed)) return null;
  return trimmed;
}

async function fetchWithTimeout(
  url: string,
  options: BreachOptions,
  headers: Record<string, string>,
): Promise<Response | null> {
  const fetchImpl = options.fetchImpl ?? fetch;
  try {
    return await fetchImpl(url, {
      headers,
      signal: AbortSignal.timeout(options.timeoutMs ?? BREACH_FETCH_TIMEOUT_MS),
      cache: "no-store",
    });
  } catch {
    return null;
  }
}

/** XposedOrNot check-email. `details=true` adds breach metadata. */
async function checkXposedOrNot(
  email: string,
  options: BreachOptions,
): Promise<BreachLookup | null> {
  const url = `https://api.xposedornot.com/v1/check-email/${encodeURIComponent(email)}?details=true`;
  const response = await fetchWithTimeout(url, options, {
    Accept: "application/json",
    "User-Agent": "QuoteDesk-BreachCheck/1.0",
  });
  if (!response) return null;
  // 429 is the documented rate-limit signal; anything non-200 is not evidence
  // about the address, so hand off rather than reporting a clean bill.
  if (!response.ok) return null;

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return null;
  }
  if (typeof body !== "object" || body === null) return null;

  const record = body as {
    Error?: string;
    breaches?: unknown;
    breach_details?: unknown;
  };

  // A missing address is 200 with an Error field: the one "not found" shape.
  if (typeof record.Error === "string") {
    return record.Error.toLowerCase().includes("not found")
      ? { status: "clean", source: "xposedornot" }
      : null;
  }

  const names = extractXposedNames(record.breaches);
  const details = Array.isArray(record.breach_details) ? record.breach_details : null;

  if (names.length === 0 && (!details || details.length === 0)) {
    return { status: "clean", source: "xposedornot" };
  }

  if (details && details.length > 0) {
    return {
      status: "breached",
      source: "xposedornot",
      namesOnly: false,
      breaches: details
        .map(readXposedDetail)
        .filter((entry): entry is BreachEntry => !!entry)
        // Biggest first: the lead rows should be the breaches that exposed the most.
        // An address with 217 names needs an order a person can read, not API order.
        .sort((a, b) => (b.recordsExposed ?? 0) - (a.recordsExposed ?? 0)),
    };
  }
  return {
    status: "breached",
    source: "xposedornot",
    namesOnly: true,
    breaches: names.map((name) => ({ name })),
  };
}

/** The plain check returns `breaches: [["Name", "Name", ...]]`. */
function extractXposedNames(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const flat: unknown[] = Array.isArray(raw[0]) ? (raw[0] as unknown[]) : raw;
  return flat.filter((name): name is string => typeof name === "string" && name.length > 0);
}

function readXposedDetail(raw: unknown): BreachEntry | null {
  if (typeof raw !== "object" || raw === null) return null;
  const entry = raw as {
    name?: string;
    records_exposed?: number;
    breach_date?: string;
    exposed_data?: unknown;
    security?: { password_risk?: string };
  };
  if (typeof entry.name !== "string" || entry.name.length === 0) return null;
  const exposedData = Array.isArray(entry.exposed_data)
    ? entry.exposed_data.filter((value): value is string => typeof value === "string")
    : undefined;
  const passwordRisk =
    typeof entry.security?.password_risk === "string" ? entry.security.password_risk : undefined;
  return {
    name: entry.name,
    ...(entry.breach_date ? { date: entry.breach_date } : {}),
    ...(typeof entry.records_exposed === "number" ? { recordsExposed: entry.records_exposed } : {}),
    ...(exposedData && exposedData.length > 0 ? { exposedData } : {}),
    ...(passwordRisk ? { passwordRisk } : {}),
  };
}

/** LeakCheck Public: source names, dates and exposed field categories. */
async function checkLeakCheck(email: string, options: BreachOptions): Promise<BreachLookup | null> {
  const url = `https://leakcheck.io/api/public?check=${encodeURIComponent(email)}`;
  const response = await fetchWithTimeout(url, options, {
    Accept: "application/json",
    "User-Agent": "QuoteDesk-BreachCheck/1.0",
  });
  if (!response) return null;
  if (!response.ok) return null;

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return null;
  }
  if (typeof body !== "object" || body === null) return null;

  const record = body as {
    success?: boolean;
    found?: number;
    fields?: unknown;
    sources?: unknown;
  };
  if (record.success !== true) return null;

  const sources = Array.isArray(record.sources)
    ? record.sources
        .filter(
          (item): item is { name: string; date?: string } =>
            typeof item === "object" &&
            item !== null &&
            typeof (item as { name?: unknown }).name === "string",
        )
        .map((item) => (typeof item.date === "string" ? item : { name: item.name }))
    : [];
  const fields = Array.isArray(record.fields)
    ? record.fields.filter((value): value is string => typeof value === "string")
    : [];
  const found = typeof record.found === "number" ? record.found : sources.length;

  if (found === 0 && sources.length === 0) {
    return { status: "clean", source: "leakcheck" };
  }
  return {
    status: "breached",
    source: "leakcheck",
    namesOnly: false,
    breaches: sources.map((item) => ({
      name: titleCaseHost(item.name),
      ...(item.date ? { date: item.date } : {}),
      ...(fields.length > 0 ? { exposedData: fields } : {}),
    })),
  };
}

/** LeakCheck returns "doordash.com"; people read "Doordash.com". */
function titleCaseHost(name: string): string {
  const [first, rest] = [name.slice(0, 1).toUpperCase(), name.slice(1)];
  return first + rest;
}

export interface EmailBreachReport {
  email: string;
  lookup: BreachLookup;
  /** Providers tried, in order, for the fallback chain to be inspectable. */
  attempted: Array<"xposedornot" | "leakcheck">;
}

/**
 * Check one address, XposedOrNot first and LeakCheck as the fallback. A 429 or
 * a network failure on the primary is the only reason to switch: a clean
 * result from the primary is an answer, not a reason to ask the second host.
 */
export async function checkEmailBreaches(
  raw: string,
  options: BreachOptions = {},
): Promise<EmailBreachReport> {
  const email = normalizeEmailInput(raw);
  if (!email) {
    return {
      email: raw.trim(),
      lookup: { status: "unavailable", reason: "That does not look like an email address." },
      attempted: [],
    };
  }

  const attempted: Array<"xposedornot" | "leakcheck"> = ["xposedornot"];
  const primary = await checkXposedOrNot(email, options);
  if (primary) return { email, lookup: primary, attempted };

  attempted.push("leakcheck");
  const fallback = await checkLeakCheck(email, options);
  if (fallback) return { email, lookup: fallback, attempted };

  return {
    email,
    lookup: {
      status: "unavailable",
      reason:
        "Both breach lookup services are busy or unreachable right now. Try again in a few minutes.",
    },
    attempted,
  };
}

/** The k-anonymity alphabet of the Pwned Passwords range API. */
export const HIBP_RANGE_URL = "https://api.pwnedpasswords.com/range/";

/**
 * The full SHA-1 of a password, upper-case hex, computed in the browser so
 * neither the password nor the full hash leaves it. Returns null when
 * WebCrypto is unavailable (an insecure origin): the caller surfaces that
 * instead of falling back to sending the password anywhere.
 */
export async function passwordHash(password: string): Promise<string | null> {
  if (typeof crypto === "undefined" || !crypto.subtle) return null;
  const digest = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(password));
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
}

/** The 5-character prefix that is the only part of the hash allowed on the wire. */
export function hashPrefix(hash: string): string {
  return hash.slice(0, 5);
}

/** The 35-character suffix compared locally against the returned range. */
export function hashSuffix(hash: string): string {
  return hash.slice(5);
}

/**
 * Split a HIBP range response into a suffix -> count map. Suffixes are the 35
 * characters after the 5-character prefix.
 */
export function parseRange(rangeBody: string): Map<string, number> {
  const out = new Map<string, number>();
  for (const line of rangeBody.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const separator = trimmed.lastIndexOf(":");
    if (separator <= 0) continue;
    const suffix = trimmed.slice(0, separator).trim().toUpperCase();
    const count = Number(trimmed.slice(separator + 1));
    if (!/^[0-9A-F]{35}$/.test(suffix) || !Number.isFinite(count)) continue;
    out.set(suffix, count);
  }
  return out;
}

export type PasswordCheck =
  | { status: "exposed"; count: number }
  | { status: "safe" }
  | { status: "unavailable"; reason: string };

/**
 * Has this password appeared in a breach? The password is hashed locally and
 * only the 5-character prefix is sent; the provider returns every suffix for
 * that prefix and the match happens here. `hash` is the full local SHA-1 (from
 * passwordHash), never recomputed from anything the network returned.
 */
export async function checkPasswordExposure(
  hash: string,
  options: BreachOptions = {},
): Promise<PasswordCheck> {
  if (!/^[0-9A-F]{40}$/.test(hash)) {
    return { status: "unavailable", reason: "The password could not be hashed." };
  }
  const prefix = hashPrefix(hash);
  const suffix = hashSuffix(hash);
  const response = await fetchWithTimeout(`${HIBP_RANGE_URL}${prefix}`, options, {
    Accept: "text/plain",
    "User-Agent": "QuoteDesk-BreachCheck/1.0",
    // Pads the response so its size cannot hint at what was queried.
    "Add-Padding": "true",
  });
  if (!response) {
    return {
      status: "unavailable",
      reason: "The password check service could not be reached. Try again shortly.",
    };
  }
  if (!response.ok) {
    return {
      status: "unavailable",
      reason: "The password check service is busy right now. Try again shortly.",
    };
  }
  let body: string;
  try {
    body = await response.text();
  } catch {
    return { status: "unavailable", reason: "The password check returned nothing readable." };
  }
  const count = parseRange(body).get(suffix);
  if (count === undefined) return { status: "safe" };
  return count > 0 ? { status: "exposed", count } : { status: "safe" };
}
