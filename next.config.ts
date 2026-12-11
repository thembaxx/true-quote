import type { NextConfig } from "next";
import createMDX from "@next/mdx";

const isDev = process.env.NODE_ENV === "development";

/**
 * Baseline security headers. Page routes get the stricter nonce CSP from src/proxy.ts
 * ('strict-dynamic', no inline scripts); this config CSP remains the policy for API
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
  /* config options here */
  output: "standalone",
  pageExtensions: ["js", "jsx", "md", "mdx", "ts", "tsx"],
  cacheComponents: true,
  partialPrefetching: true,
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
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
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
