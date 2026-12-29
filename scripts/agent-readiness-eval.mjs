// Agent-readiness eval: scores the search-engine and AI-agent surfaces
// shipped in the SEO pass (canonical facts, sitemap, robots rules for AI
// crawlers, llms.txt / llms-full.txt briefings, structured data, OG image)
// the way an answer engine or agent would consume them.
//
// Run with `pnpm eval:agents` for the deterministic static half (source
// files and pure route functions only: no network, no model). Add
// BASE_URL=http://localhost:3000 (against `pnpm start`) for the live half:
// real fetches of /, /robots.txt, /sitemap.xml, the llms files and the OG
// image, including AI-crawler user-agent probes. Unlike eval:routing this
// eval is a gate: every check is deterministic, so any FAIL exits 1.

import "./lib/alias-hooks.mjs";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const read = (rel) => readFileSync(join(ROOT, rel), "utf8");

let passed = 0;
let failed = 0;
const failures = [];

function check(section, name, ok, detail = "") {
  if (ok) {
    passed += 1;
    console.log(`  PASS ${name}${detail ? ` (${detail})` : ""}`);
  } else {
    failed += 1;
    failures.push(`${section}: ${name}`);
    console.log(`  FAIL ${name}${detail ? ` (${detail})` : ""}`);
  }
}

function section(title) {
  console.log(`\n${title}`);
}

/* ------------------------------------------------------------------ *
 * Static half: canonical facts, sitemap, robots, briefings, metadata.
 * ------------------------------------------------------------------ */

const { SITE_URL, SITE_NAME, SITE_OPERATOR, SITE_DESCRIPTION } = await import("../src/lib/site.ts");
const sitemap = (await import("../src/app/sitemap.ts")).default;
const robots = (await import("../src/app/robots.ts")).default;

section("Canonical facts (src/lib/site.ts)");
check("site", "origin is https", SITE_URL.startsWith("https://"), SITE_URL);
check(
  "site",
  "name and operator set",
  SITE_NAME === "QuoteDesk" && SITE_OPERATOR === "ClearCompare SA",
);
check(
  "site",
  "description fits a search snippet",
  SITE_DESCRIPTION.length <= 165,
  `${SITE_DESCRIPTION.length} chars`,
);
check("site", "no em-dash in description", !SITE_DESCRIPTION.includes("—"));

section("Sitemap (src/app/sitemap.ts)");
const urls = sitemap();
const paths = urls.map((u) => u.url.replace(SITE_URL, "") || "/");
// The same list tests/unit/agent-readiness.test.ts asserts, in sitemap order.
const CONTENT_ROUTES = [
  "/",
  "/renewal",
  "/breach-check",
  "/help",
  "/limits",
  "/data-usage",
  "/privacy",
  "/accessibility",
];
check(
  "sitemap",
  "the content routes, in order, with no extras",
  paths.join(",") === CONTENT_ROUTES.join(","),
  paths.join(", "),
);
check("sitemap", "home first at priority 1", paths[0] === "/" && urls[0].priority === 1);
check(
  "sitemap",
  "no api, redirect or noindex partner routes",
  urls.every(
    (u) => !u.url.includes("/api/") && !u.url.endsWith("/quote") && !u.url.endsWith("/partner"),
  ),
);
check(
  "sitemap",
  "every entry dated and under the canonical origin",
  urls.every(
    (u) =>
      u.url.startsWith(SITE_URL) &&
      u.lastModified instanceof Date &&
      !Number.isNaN(u.lastModified.getTime()),
  ),
);

section("Robots (src/app/robots.ts)");
const rules = robots();
const byAgent = new Map(
  (Array.isArray(rules.rules) ? rules.rules : [rules.rules]).map((r) => [r.userAgent, r]),
);
const wildcard = byAgent.get("*");
check(
  "robots",
  "wildcard allows content, disallows /api/",
  wildcard?.allow === "/" && String(wildcard?.disallow).includes("/api/"),
);
const aiGroup = (Array.isArray(rules.rules) ? rules.rules : []).find((r) =>
  [r.userAgent].flat().includes("GPTBot"),
);
const aiAgents = aiGroup ? [aiGroup.userAgent].flat() : [];
for (const bot of ["GPTBot", "ClaudeBot", "PerplexityBot", "Google-Extended"]) {
  check("robots", `${bot} explicitly welcomed`, aiAgents.includes(bot));
}
check("robots", "ai group also excludes /api/", String(aiGroup?.disallow).includes("/api/"));
check("robots", "sitemap pointer on canonical origin", rules.sitemap === `${SITE_URL}/sitemap.xml`);
check("robots", "host matches origin", rules.host === SITE_URL);

section("llms.txt (public/llms.txt)");
const llmsPath = join(ROOT, "public/llms.txt");
check("llms.txt", "file exists", existsSync(llmsPath));
const llms = existsSync(llmsPath) ? read("public/llms.txt") : "";
check("llms.txt", "opens with the project H1", llms.startsWith("# QuoteDesk"));
check("llms.txt", "has the blockquote summary", /^> /m.test(llms));
const llmsLinks = [...llms.matchAll(/\]\((https:\/\/[^)]+)\)/g)].map((m) => m[1]);
check("llms.txt", "links at least four pages", llmsLinks.length >= 4, `${llmsLinks.length} links`);
check(
  "llms.txt",
  "every link on the canonical origin",
  llmsLinks.every((u) => u.startsWith(SITE_URL)),
);
check(
  "llms.txt",
  "content links are in the sitemap (briefing files exempt)",
  llmsLinks.every((u) => {
    const p = u.replace(SITE_URL, "") || "/";
    return paths.includes(p) || p === "/llms.txt" || p === "/llms-full.txt";
  }),
);
check("llms.txt", "no em-dash", !llms.includes("—"));

section("llms-full.txt (public/llms-full.txt)");
const fullPath = join(ROOT, "public/llms-full.txt");
check("llms-full", "file exists", existsSync(fullPath));
const full = existsSync(fullPath) ? read("public/llms-full.txt") : "";
check("llms-full", "opens with an H1", full.startsWith("# QuoteDesk"));
for (const topic of ["Medical aid", "personal loan", "shortlist", "indicative"]) {
  check("llms-full", `covers "${topic}"`, full.toLowerCase().includes(topic.toLowerCase()));
}
check("llms-full", "states shortlisting is not an application", /not an application/i.test(full));
check("llms-full", "states the opt-in contact rule", /tick the callback box/i.test(full));
check("llms-full", "no em-dash", !full.includes("—"));
check(
  "llms-full",
  "sane briefing size",
  full.length > 1500 && full.length < 20000,
  `${full.length} chars`,
);

section("Metadata and structured data (source)");
const layout = read("src/app/layout.tsx");
check("metadata", "metadataBase reads the shared origin", layout.includes("new URL(SITE_URL)"));
check("metadata", "canonical root declared", /canonical:\s*"\//.test(layout));
check(
  "metadata",
  "markdown alternate to llms.txt",
  layout.includes('"text/markdown": "/llms.txt"'),
);
check(
  "metadata",
  "robots index follow",
  layout.includes("index: true") && layout.includes("follow: true"),
);
check("metadata", "en_ZA locale", layout.includes('locale: "en_ZA"'));
check("metadata", "JSON-LD graph present", layout.includes("application/ld+json"));
for (const type of ["Organization", "WebSite", "SoftwareApplication"]) {
  check("metadata", `JSON-LD includes ${type}`, layout.includes(`"@type": "${type}"`));
}
check("metadata", "no invented aggregateRating", !layout.includes("aggregateRating"));

const { pageMetadata, OG_IMAGE } = await import("../src/lib/seo.ts");
for (const route of ["/renewal", "/help", "/limits", "/data-usage", "/privacy", "/accessibility"]) {
  const meta = pageMetadata(route);
  check("metadata", `${route} declares its own canonical`, meta.alternates?.canonical === route);
  check("metadata", `${route} declares its own og url`, meta.openGraph?.url === route);
  check(
    "metadata",
    `${route} description fits a search snippet`,
    typeof meta.description === "string" &&
      meta.description.length <= 160 &&
      !meta.description.includes("—"),
    `${meta.description?.length ?? 0} chars`,
  );
  const images = [meta.openGraph?.images].flat().filter(Boolean);
  check(
    "metadata",
    `${route} OG card carries the generated image with dimensions`,
    images.some(
      (img) =>
        typeof img === "object" &&
        "url" in img &&
        img.url === OG_IMAGE.url &&
        img.width === 1200 &&
        img.height === 630,
    ),
  );
  const twitterImages = [meta.twitter?.images].flat().filter(Boolean);
  check(
    "metadata",
    `${route} Twitter card carries the image`,
    meta.twitter?.card === "summary_large_image" &&
      twitterImages.some(
        (img) =>
          typeof img === "object" &&
          "url" in img &&
          img.url === OG_IMAGE.url &&
          img.width === 1200 &&
          img.height === 630,
      ),
  );
}
const partnerLayout = read("src/app/partner/layout.tsx");
check(
  "metadata",
  "/partner share rooms are noindex",
  partnerLayout.includes("index: false") && partnerLayout.includes("follow: false"),
);
check("metadata", "root OG card carries the generated image", layout.includes("OG_IMAGE"));

section("Facts drift (same story on every surface)");
// The rates year comes from the canonical dataset vintage, not a UI footer:
// the audit feed that used to state it was removed, and the dataset metadata
// (src/lib/data/rate-card.ts) is what every surface derives from.
const rateMetaSrc = read("src/lib/data/rate-card.ts");
const ratesYear = rateMetaSrc.match(/effectiveFrom:\s*"(\d{4})-/)?.[1] ?? null;
check(
  "drift",
  "dataset vintage states its rates year",
  ratesYear !== null,
  ratesYear ?? "not found",
);
const fullRatesYear = full.match(/indicative[^.\n]*?\b(20\d\d)\b/i)?.[1] ?? null;
check(
  "drift",
  "briefing never contradicts the rates year",
  fullRatesYear === null || fullRatesYear === ratesYear,
  fullRatesYear ?? "no year claimed",
);
check("drift", "operator named in llms.txt", llms.includes(SITE_OPERATOR));
check("drift", "operator named in llms-full.txt", full.includes(SITE_OPERATOR));
check("drift", "tagline verbatim in llms.txt", llms.includes("Ask once. Compare side by side."));
for (const category of ["medical aid", "car cover", "personal loans"]) {
  check("drift", `briefing covers ${category}`, full.toLowerCase().includes(category));
}

section("OG image (src/app/opengraph-image.tsx)");
const ogPath = join(ROOT, "src/app/opengraph-image.tsx");
check("og", "generator exists", existsSync(ogPath));
const og = existsSync(ogPath) ? read("src/app/opengraph-image.tsx") : "";
check(
  "og",
  "1200x630 png",
  og.includes("width: 1200") && og.includes("height: 630") && og.includes("image/png"),
);
check("og", "no fetched assets", !/https?:\/\//.test(og.replace(/^\s*\/\/.*$/gm, "")));

/* ------------------------------------------------------------------ *
 * Live half (opt-in): real fetches against a running server.
 * ------------------------------------------------------------------ */

const BASE = (process.env.BASE_URL ?? "").replace(/\/$/, "");
if (BASE) {
  section(`Live fetches (${BASE})`);
  const fetchChecked = async (path, okStatuses = [200]) => {
    try {
      const res = await fetch(BASE + path, { redirect: "follow" });
      const text = await res.text();
      return {
        status: res.status,
        headers: res.headers,
        text,
        ok: okStatuses.includes(res.status),
      };
    } catch (e) {
      return { status: 0, headers: new Headers(), text: `fetch error: ${e.message}`, ok: false };
    }
  };

  const home = await fetchChecked("/");
  check("live", "home 200", home.ok);
  check(
    "live",
    "home publishes South African Open Graph locale",
    /<meta[^>]*property="og:locale"[^>]*content="en_ZA"/.test(home.text),
  );
  const canonicalTag = home.text.match(/<link[^>]*rel="canonical"[^>]*>/)?.[0] ?? "";
  check(
    "live",
    "home canonical absolute",
    canonicalTag.includes(`href="${SITE_URL}"`) || canonicalTag.includes(`href="${SITE_URL}/"`),
    canonicalTag,
  );
  check("live", "home markdown alternate", home.text.includes("/llms.txt"));
  const ldMatch = home.text.match(/application\/ld\+json[^>]*>(.*?)<\/script>/s);
  let ldOk = false;
  try {
    const graph = JSON.parse(ldMatch[1]);
    ldOk = (graph["@graph"] ?? []).some((n) => n["@type"] === "SoftwareApplication");
  } catch {
    ldOk = false;
  }
  check("live", "home JSON-LD parses with SoftwareApplication", ldOk);

  const robotsTxt = await fetchChecked("/robots.txt");
  check("live", "robots.txt served", robotsTxt.ok && robotsTxt.text.includes("Sitemap:"));
  const sitemapXml = await fetchChecked("/sitemap.xml");
  check(
    "live",
    "sitemap.xml served with routes",
    sitemapXml.ok && sitemapXml.text.includes("<loc>"),
  );
  const llmsLive = await fetchChecked("/llms.txt");
  check("live", "llms.txt served", llmsLive.ok && llmsLive.text.startsWith("# QuoteDesk"));
  check(
    "live",
    "llms.txt Link header to llms-full",
    (llmsLive.headers.get("link") ?? "").includes("llms-full.txt"),
  );
  const fullLive = await fetchChecked("/llms-full.txt");
  check("live", "llms-full.txt served", fullLive.ok && fullLive.text.length > 1500);

  try {
    const res = await fetch(BASE + "/opengraph-image");
    const type = res.headers.get("content-type") ?? "";
    check("live", "og image is png", res.status === 200 && type.startsWith("image/png"), type);
  } catch {
    check("live", "og image is png", false, "fetch failed");
  }

  // Link integrity: every sitemap route and every llms.txt link resolves,
  // and every in-page TOC anchor on the legal pages points at an id that
  // exists. Drift here is how agent surfaces rot silently.
  for (const u of urls) {
    const p = u.url.replace(SITE_URL, "") || "/";
    const r = await fetchChecked(p);
    check("live", `sitemap route ${p} 200`, r.ok);
  }
  for (const link of llmsLinks) {
    const p = link.replace(SITE_URL, "") || "/";
    const r = await fetchChecked(p);
    check("live", `llms.txt link ${p} 200`, r.ok);
  }
  for (const p of ["/privacy", "/data-usage", "/accessibility", "/help"]) {
    const r = await fetchChecked(p);
    const ids = new Set([...r.text.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
    const hrefs = [...r.text.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]);
    const missing = hrefs.filter((h) => !ids.has(h));
    check(
      "live",
      `${p} anchors resolve`,
      r.ok && missing.length === 0,
      missing.join(",") || `${hrefs.length} anchors`,
    );
  }

  // Weight budgets for the static SEO surfaces: HTML only (JS/CSS chunks
  // are the desk app's concern, judged in the browser audits).
  for (const p of ["/help", "/privacy", "/data-usage", "/accessibility"]) {
    const r = await fetchChecked(p);
    const bytes = Buffer.byteLength(r.text);
    check(
      "live",
      `${p} HTML under 250KB`,
      r.ok && bytes < 250_000,
      `${Math.round(bytes / 1024)}KB`,
    );
  }

  for (const ua of ["GPTBot", "ClaudeBot", "PerplexityBot"]) {
    try {
      const res = await fetch(BASE + "/", { headers: { "User-Agent": ua } });
      check("live", `${ua} user-agent gets 200`, res.status === 200);
    } catch {
      check("live", `${ua} user-agent gets 200`, false, "fetch failed");
    }
  }
} else {
  section("Live fetches");
  console.log(
    "  SKIP set BASE_URL=http://localhost:3000 against `pnpm start` to run the live half",
  );
}

/* ------------------------------------------------------------------ */

const total = passed + failed;
console.log(
  `\nAGENT READINESS: ${passed}/${total} checks passed (${Math.round((passed / total) * 100)}%)`,
);
if (failures.length) {
  console.log("Failures:");
  for (const f of failures) console.log(`  - ${f}`);
}
process.exit(failed === 0 ? 0 : 1);
