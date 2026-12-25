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
  return SEO_ROUTES.map((route) => ({
    // No trailing slash: the rendered canonical for "/" drops it, and every
    // sitemap loc should match its canonical byte for byte.
    url: route.path === "/" ? SITE_URL : `${SITE_URL}${route.path}`,
    lastModified: new Date(route.lastModified),
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));
}
