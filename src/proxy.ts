import { NextResponse, type NextRequest } from "next/server";

/**
 * Per-request CSP nonce for page routes (Next 16 proxy convention; see the CSP guide in
 * next/dist/docs). A fresh nonce per request lets page scripts run under
 * 'strict-dynamic' without 'unsafe-inline', so anything injected without the nonce —
 * the only hole a script-src 'unsafe-inline' policy leaves open — does not execute.
 *
 * Trade-offs, accepted deliberately: reading the nonce in the root layout makes every
 * page dynamically rendered (no static shell, no PPR) — this app is a single-instance
 * interactive desk, so the cost is a server render per navigation, which the desk's
 * client-heavy pages already pay in hydration. Static legal/help pages give up CDN-style
 * caching for the same strict policy. Prefetches skip the proxy (matcher below) and fall
 * back to the next.config CSP, whose 'unsafe-inline' still permits them; browsers enforce
 * the intersection of both policies on the document, so the nonce policy remains binding
 * for the pages it stamps.
 *
 * Styles keep 'unsafe-inline': motion/react set inline style attributes, which a nonce
 * does not cover, and a style attribute is not script execution.
 */
export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const isDev = process.env.NODE_ENV === "development";
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https://www.google.com",
    "font-src 'self' data:",
    `connect-src 'self'${isDev ? " ws: wss:" : ""}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    {
      source: "/((?!api|_next/static|_next/image|favicon.ico).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
