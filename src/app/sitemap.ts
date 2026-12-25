import type { MetadataRoute } from "next";
import { SEO_ROUTES } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

/**
 * Generated from the shared route registry in `src/lib/seo.ts`: every
 * indexable page appears once, with the same canonical path its metadata
 * declares. `/quote` redirects to `/` and `/api/*` machine endpoints are
 * excluded (see robots.ts); `/partner` share rooms are noindex.
 */
export default function sitemap(): MetadataRoute.Sitemap {
<<<<<<< HEAD
  return SEO_ROUTES.map((route) => ({
    // No trailing slash: the rendered canonical for "/" drops it, and every
    // sitemap loc should match its canonical byte for byte.
    url: route.path === "/" ? SITE_URL : `${SITE_URL}${route.path}`,
    lastModified: new Date(route.lastModified),
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));
=======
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
      url: `${SITE_URL}/limits`,
      lastModified: reviewed,
      changeFrequency: "yearly",
      priority: 0.6,
    },
    {
      url: `${SITE_URL}/data-usage`,
      lastModified: reviewed,
      changeFrequency: "yearly",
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
>>>>>>> 296901d1998dd723c1ff4fe2ba27d2d124dabd1b
}
