/**
 * Request guards shared by the POST routes: a streamed body-size cap that counts actual
 * bytes (a declared content-length is attacker-controlled and chunked requests have none),
 * a JSON content-type requirement (a cross-origin "simple request" cannot send one without
 * a CORS preflight, which these routes never grant), and an origin/site check for browser
 * callers. Non-browser clients send no Origin and are judged by the limiters instead.
 */

export const MAX_JSON_BODY_BYTES = 1_048_576;

export type LimitedJsonRead =
  | { status: "ok"; value: unknown }
  | { status: "too-large" }
  | { status: "malformed" };

/**
 * Reads a request body under a hard byte cap, counting bytes as they arrive and cancelling
 * the stream the moment the cap is exceeded — never buffering an unbounded body to parse.
 */
export async function readJsonWithLimit(
  request: Pick<Request, "headers" | "body">,
  maxBytes: number = MAX_JSON_BODY_BYTES,
): Promise<LimitedJsonRead> {
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(declared) && declared > maxBytes) return { status: "too-large" };

  if (!request.body) return { status: "malformed" };
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        return { status: "too-large" };
      }
      chunks.push(value);
    }
  } catch {
    return { status: "malformed" };
  }

  const text = new TextDecoder().decode(concatBytes(chunks, total));
  try {
    return { status: "ok", value: JSON.parse(text) as unknown };
  } catch {
    return { status: "malformed" };
  }
}

function concatBytes(chunks: Uint8Array[], total: number): Uint8Array {
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

/**
 * True when a browser caller is cross-origin: an Origin header naming another host, or a
 * Sec-Fetch-Site of cross-site. Same-origin app traffic and header-less API clients pass.
 */
export function isForeignBrowserRequest(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (origin) {
    try {
      // The Host header, not the url host: request.url is built from the
      // listen address, so `next dev -H 0.0.0.0` reads http://0.0.0.0:3000/...
      // while the browser's Origin names the host it connected to
      // (localhost:3000) — comparing against the url host refused every real
      // browser submit in local dev. The Host header is the per-request host
      // the caller actually addressed; the url host remains the fallback for
      // header-less internal calls.
      const host = request.headers.get("host") ?? new URL(request.url).host;
      return new URL(origin).host !== host;
    } catch {
      return true;
    }
  }
  return request.headers.get("sec-fetch-site") === "cross-site";
}

/**
 * The POST gate both write routes share: JSON in, same-site callers only. Returns the
 * refusal response, or null when the request may proceed to its own validation.
 */
export function guardPostRequest(request: Request): Response | null {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return Response.json({ error: "Expected a JSON request." }, { status: 415 });
  }
  if (isForeignBrowserRequest(request)) {
    return Response.json({ error: "Requests must come from the desk itself." }, { status: 403 });
  }
  return null;
}
