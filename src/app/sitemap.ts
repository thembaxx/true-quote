import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/**
 * The indexable content routes. `/quote` redirects to the desk and the
 * `/api/*` machine endpoints are excluded (see robots.ts), so neither
 * appears here. Static pages carry the December 2026 review date their
 * legal pages state; the desk carries today's metadata refresh.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const reviewed = new Date("2026-12-01");
  return [
    {
      // No trailing slash: the rendered canonical for "/" drops it, and the
      // sitemap loc should match the canonical byte for byte.
      url: SITE_URL,
      lastModified: new Date("2026-12-11"),
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${SITE_URL}/renewal`,
      lastModified: new Date("2026-12-23"),
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/help`,
      lastModified: reviewed,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/data-usage`,
      lastModified: reviewed,
      changeFrequency: "yearly",
      priority: 0.6,
    },
    {
      url: `${SITE_URL}/limits`,
      lastModified: new Date("2026-12-25"),
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${SITE_URL}/privacy`,
      lastModified: reviewed,
      changeFrequency: "yearly",
      priority: 0.5,
    },
    {
      url: `${SITE_URL}/accessibility`,
      lastModified: reviewed,
      changeFrequency: "yearly",
      priority: 0.5,
    },
  ];
}
