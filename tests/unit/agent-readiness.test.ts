import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { OG_IMAGE, pageMetadata, SEO_ROUTES } from "@/lib/seo";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";

// The agent/SEO surfaces from the discoverability pass, locked as behaviour:
// canonical facts, sitemap coverage, AI-crawler robots rules, and the
// llms.txt briefings agents actually read. The live-fetch half of this
// contract is scripts/agent-readiness-eval.mjs (`pnpm eval:agents`).

describe("canonical site facts", () => {
  it("uses an https origin with a snippet-sized description", () => {
    expect(SITE_URL.startsWith("https://")).toBe(true);
    expect(SITE_URL.endsWith("/")).toBe(false);
    expect(SITE_DESCRIPTION.length).toBeLessThanOrEqual(165);
    expect(SITE_DESCRIPTION).not.toContain("—");
  });
});

describe("sitemap", () => {
  it("lists the content routes, home first at priority 1", () => {
    const urls = sitemap();
<<<<<<< HEAD
    expect(urls).toHaveLength(SEO_ROUTES.length);
=======
    expect(urls).toHaveLength(7);
>>>>>>> 296901d1998dd723c1ff4fe2ba27d2d124dabd1b
    expect(urls[0].url).toBe(SITE_URL);
    expect(urls[0].priority).toBe(1);
    const paths = urls.map((u) => u.url.replace(SITE_URL, "") || "/");
    expect(paths).toEqual([
      "/",
      "/renewal",
      "/help",
      "/limits",
      "/data-usage",
      "/privacy",
      "/accessibility",
    ]);
  });

  it("excludes api and redirect routes and dates every entry", () => {
    for (const entry of sitemap()) {
      expect(entry.url).not.toContain("/api/");
      expect(entry.url.endsWith("/quote")).toBe(false);
      expect(entry.url.endsWith("/partner")).toBe(false);
      expect(entry.lastModified).toBeInstanceOf(Date);
    }
  });
});

describe("page metadata and social cards", () => {
  it("gives every indexable route its own canonical, description and social card", () => {
    for (const route of SEO_ROUTES) {
      const meta = pageMetadata(route.path);
      expect(meta.description).toBe(route.description);
      expect(String(meta.description).length).toBeLessThanOrEqual(160);
      expect(String(meta.description)).not.toContain("—");
      expect(meta.alternates?.canonical).toBe(route.path);
      const og = meta.openGraph as {
        url?: string;
        title?: string;
        description?: string;
        images?: Array<{ url: string; width: number; height: number; alt?: string }>;
      };
      expect(og.url).toBe(route.path);
      expect(og.description).toBe(route.description);
      expect(og.title).toContain(SITE_NAME);
      expect(og.images?.[0]).toMatchObject({
        url: OG_IMAGE.url,
        width: 1200,
        height: 630,
      });
      expect(og.images?.[0]?.alt).toBe(OG_IMAGE.alt);
      const twitter = meta.twitter as {
        card?: string;
        title?: string;
        description?: string;
        images?: Array<{ url: string; alt?: string; width?: number; height?: number }>;
      };
      expect(twitter.card).toBe("summary_large_image");
      expect(twitter.description).toBe(route.description);
      expect(twitter.images?.[0]).toMatchObject({
        url: OG_IMAGE.url,
        alt: OG_IMAGE.alt,
        width: 1200,
        height: 630,
      });
    }
  });

  it("descriptions are unique across routes", () => {
    const descriptions = SEO_ROUTES.map((route) => route.description);
    expect(new Set(descriptions).size).toBe(descriptions.length);
  });
});

describe("robots", () => {
  it("welcomes AI crawlers on content and excludes /api/ for everyone", () => {
    const rules = robots();
    const list = Array.isArray(rules.rules) ? rules.rules : [rules.rules];
    const wildcard = list.find((r) => r.userAgent === "*");
    expect(wildcard?.allow).toBe("/");
    expect(String(wildcard?.disallow)).toContain("/api/");

    const ai = list.find((r) => [r.userAgent].flat().includes("GPTBot"));
    const agents = ai ? [ai.userAgent].flat() : [];
    for (const bot of ["GPTBot", "ClaudeBot", "PerplexityBot", "Google-Extended"]) {
      expect(agents).toContain(bot);
    }
    expect(String(ai?.disallow)).toContain("/api/");
    expect(rules.sitemap).toBe(`${SITE_URL}/sitemap.xml`);
    expect(rules.host).toBe(SITE_URL);
  });
});

describe("llms briefings", () => {
  const llms = readFileSync("public/llms.txt", "utf8");
  const full = readFileSync("public/llms-full.txt", "utf8");

  it("llms.txt follows the spec shape and links only real routes", () => {
    expect(llms.startsWith("# QuoteDesk")).toBe(true);
    expect(llms).toMatch(/^> /m);
    expect(llms).not.toContain("—");
    const links = [...llms.matchAll(/\]\((https:\/\/[^)]+)\)/g)].map((m) => m[1]);
    expect(links.length).toBeGreaterThanOrEqual(4);
    const paths = sitemap().map((u) => u.url.replace(SITE_URL, "") || "/");
    for (const link of links) {
      expect(link.startsWith(SITE_URL)).toBe(true);
      const p = link.replace(SITE_URL, "") || "/";
      expect(paths.includes(p) || p === "/llms-full.txt").toBe(true);
    }
  });

  it("llms-full.txt states the grounded facts agents must not distort", () => {
    expect(full.startsWith("# QuoteDesk")).toBe(true);
    expect(full).not.toContain("—");
    expect(full).toMatch(/not an application/i);
    expect(full).toMatch(/tick the callback box/i);
    expect(full.toLowerCase()).toContain("medical aid");
    expect(full.toLowerCase()).toContain("personal loan");
    expect(full.toLowerCase()).toContain("indicative");
  });
});

describe("layout metadata source", () => {
  const layout = readFileSync("src/app/layout.tsx", "utf8");

  it("wires canonical, markdown alternate and structured data", () => {
    expect(layout).toContain("new URL(SITE_URL)");
    expect(layout).toContain('"text/markdown": "/llms.txt"');
    expect(layout).toContain("application/ld+json");
    for (const type of ["Organization", "WebSite", "SoftwareApplication"]) {
      expect(layout).toContain(`"@type": "${type}"`);
    }
    expect(layout).not.toContain("aggregateRating");
  });
});
