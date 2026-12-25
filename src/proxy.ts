import { NextResponse, type NextRequest } from "next/server";

/**
 * Per-request CSP nonce for page routes (Next 16 proxy convention; see the CSP guide in
 * next/dist/docs). A fresh nonce per request lets the inline theme script run
 * without 'unsafe-inline', so injections without the nonce do not execute.
 *
 * No 'strict-dynamic': with Cache Components the static shell (including the
 * framework script tags) is prerendered at build time and cannot carry a
 * per-request nonce, and strict-dynamic disables the 'self' allowlist those
 * shell scripts rely on — production pages rendered but never hydrated
 * (measured: every framework chunk blocked). 'self' covers the same-origin
 * framework bundles; this app serves no user-controlled same-origin scripts,
 * so host allowlisting loses nothing strict-dynamic would have added here.
 * The one inline script a prerendered shell still emits — React's streaming
 * reveal helper for Suspense segments — is pinned by its sha256 hash below
 * (Next's CSP guide notes PPR is otherwise incompatible with nonce CSP);
 * re-verify the hash after React upgrades if it starts blocking again.
 *
 * Trade-offs, accepted deliberately: reading the nonce in the root layout
 * used to make every page dynamically rendered; the layouts's nonce scripts
 * now sit in a Suspense hole (src/app/layout.tsx) so shells prerender and
 * only the nonce hole renders per request. Prefetches skip the proxy
 * (matcher below) and fall back to the next.config CSP, whose
 * 'unsafe-inline' still permits them; browsers enforce the intersection of
 * both policies on the document, so the nonce policy remains binding for
 * the pages it stamps.
 *
 * Styles keep 'unsafe-inline': motion/react set inline style attributes, which a nonce
 * does not cover, and a style attribute is not script execution.
 */
export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const isDev = process.env.NODE_ENV === "development";
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'sha256-7mu4H06fwDCjmnxxr/xNHyuQC6pLTHr4M2E4jXw5WZs='${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "media-src 'self' blob:",
    "font-src 'self' data:",
    `connect-src 'self' wss://generativelanguage.googleapis.com${isDev ? " ws: wss:" : ""}`,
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
  response.headers.set("X-Frame-Options", "DENY");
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
