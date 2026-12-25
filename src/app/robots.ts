import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/**
 * Crawl policy. QuoteDesk wants to be found and cited: search engines and
 * AI answer/citation crawlers are explicitly welcome on the content pages
 * (the llms.txt briefing at /llms.txt is written for them). The `/api/*`
 * machine endpoints are excluded for every agent, named or not: they are
 * conversation plumbing, not content. `/partner` share rooms stay crawlable
 * so their `noindex` metadata can be read and social previews still work.
 */
const AI_CRAWLERS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
  "Applebot-Extended",
  "CCBot",
  "meta-externalagent",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: "/api/",
      },
      {
        userAgent: AI_CRAWLERS,
        allow: "/",
        disallow: "/api/",
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
