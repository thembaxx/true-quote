import type { NextConfig } from "next";
import createMDX from "@next/mdx";

const isDev = process.env.NODE_ENV === "development";

// Stream C bet prototypes (plans/037): camera and microphone stay denied
// unless the matching NEXT_PUBLIC_BET_* flag is "1" when this config loads.
const cameraPolicy = process.env.NEXT_PUBLIC_BET_PHOTO === "1" ? "camera=(self)" : "camera=()";
const microphonePolicy =
  process.env.NEXT_PUBLIC_BET_VOICE === "1" ? "microphone=(self)" : "microphone=()";

/**
 * Baseline security headers. Page routes get the stricter nonce CSP from src/proxy.ts
 * ('self' plus a per-request nonce and a pinned sha256 for React's streaming reveal
 * helper; see that file for why there is deliberately no 'strict-dynamic'); this
 * config CSP remains the policy for API
 * responses, static assets, and prefetches the proxy skips, and browsers enforce the
 * intersection where both apply. Everything is same-origin: nothing may be framed,
 * embedded as an object, or submitted off-site. Development relaxes script evaluation
 * for the dev client's HMR only.
 */
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https://www.google.com",
  "font-src 'self' data:",
  // WebSocket allowances exist only for the dev client's HMR; in production a wildcard
  // socket policy would be an any-host exfiltration channel if script injection ever lands.
  `connect-src 'self'${isDev ? " ws: wss:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const nextConfig: NextConfig = {
  // Keep the development badge off the composer’s Stop control.
  devIndicators: false,
  output: "standalone",
  // React Compiler (Rust port in Turbopack): automatic memoization for the
  // heavily re-rendered desk surfaces (streaming turns re-render per token).
  reactCompiler: true,
  experimental: {
    turbopackRustReactCompiler: true,
    // Deliberately no inlineCss: the single shared stylesheet is cached
    // immutably across pages and repeat visits, and inlining duplicates it
    // into every HTML payload (the agent-readiness eval budgets legal-page
    // HTML at 250KB — inlining blew through it via RSC duplication).
    // Dev-only: compile client dynamic-import targets (reply surface, live
    // panels, jspdf) on first request instead of up front.
    turbopackLazyDynamicImports: true,
    // @phosphor-icons/react is imported by name in ~46 files; rewriting to
    // per-icon modules keeps the barrel out of the dev compile graph.
    optimizePackageImports: ["@phosphor-icons/react"],
    // Dev only: after Turbopack snapshots its cache to disk, evict the
    // in-memory copies instead of retaining them for the session. Evicted
    // work reloads from the filesystem cache on demand.
    turbopackMemoryEviction: "full",
    // Dev only: defer SSR dynamic-import targets (live panels) until a
    // server render actually reaches them.
    turbopackLazyDynamicImportsSSR: true,
    // Dev-only request timelines (slow /api/generate-ui runs) in DevTools.
    requestInsights: true,
    agentUpgrade: "latest",
  },
  pageExtensions: ["js", "jsx", "md", "mdx", "ts", "tsx"],
  // Each page needs the request nonce on the framework bootstrap scripts.
  // A prerendered shell cannot supply it.
  cacheComponents: false,
  partialPrefetching: false,
  outputFileTracingIncludes: {
    "/api/ocr/*": [
      "./node_modules/tesseract.js/dist/worker.min.js",
      "./node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js",
      "./node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
    ],
  },
  poweredByHeader: false,
  images: {
    remotePatterns: [{ protocol: "https", hostname: "www.google.com", pathname: "/s2/favicons" }],
  },
  async headers() {
    return [
      {
        // Agent discovery: each briefing file points at the other.
        source: "/llms.txt",
        headers: [{ key: "Link", value: '</llms-full.txt>; rel="alternate"; type="text/plain"' }],
      },
      {
        source: "/llms-full.txt",
        headers: [{ key: "Link", value: '</llms.txt>; rel="alternate"; type="text/plain"' }],
      },
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: CSP },
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: `${cameraPolicy}, ${microphonePolicy}, geolocation=()`,
          },
        ],
      },
      // Only the local OCR worker needs WebAssembly.
      {
        source: "/api/ocr/worker.js",
        headers: [
          {
            key: "Content-Security-Policy",
            value: "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'",
          },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

/* MDX pilot (plans/019): compiles .mdx only; .md stays plain docs. */
const withMDX = createMDX();

export default withMDX(nextConfig);
