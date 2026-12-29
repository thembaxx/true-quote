import type { Metadata } from "next";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site";

/**
 * One registry for the indexable pages: canonical path, search title and
 * description, sitemap dates and the shared social card. Page metadata
 * exports and `src/app/sitemap.ts` both read from here, so a route cannot
 * ship with a canonical URL the sitemap omits or a social card that differs
 * from the page's search description.
 */
export type SeoRoute = {
  path: string;
  title: string;
  description: string;
  /** ISO date the page's content or metadata was last reviewed. */
  lastModified: string;
  changeFrequency: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
  priority: number;
};

/**
 * The generated social card at `src/app/opengraph-image.tsx`. Kept as an
 * explicit descriptor so every page's Open Graph and Twitter tags carry the
 * absolute image URL, dimensions, type and alt text instead of relying on a
 * child route inheriting them by accident.
 */
export const OG_IMAGE = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: "QuoteDesk: compare South African medical aid, car cover and personal loans side by side",
  type: "image/png",
};

export const SEO_ROUTES: readonly SeoRoute[] = [
  {
    path: "/",
    title: "Ask once. Compare side by side.",
    description: SITE_DESCRIPTION,
    lastModified: "2026-12-25",
    changeFrequency: "weekly",
    priority: 1,
  },
  {
    path: "/renewal",
    title: "Medical aid renewal check",
    description:
      "See what published 2027 South African medical scheme rates mean for your household, compared with what you pay now, with the catch first.",
    lastModified: "2026-12-25",
    changeFrequency: "monthly",
    priority: 0.9,
  },
  {
    path: "/breach-check",
    title: "Email and password breach check",
    description:
      "Check whether an email address appears in public breach indexes, and whether a password has leaked, without either being stored.",
    lastModified: "2026-12-29",
    changeFrequency: "monthly",
    priority: 0.7,
  },
  {
    path: "/help",
    title: "Help & frequently asked questions",
    description:
      "How QuoteDesk compares South African medical aid, car cover and personal loans, where prices come from, and what shortlisting a quote does.",
    lastModified: "2026-12-25",
    changeFrequency: "monthly",
    priority: 0.8,
  },
  {
    path: "/limits",
    title: "What QuoteDesk cannot answer yet",
    description:
      "Questions QuoteDesk cannot price honestly from dated South African rate tables yet, what is missing, and what the desk can still do instead.",
    lastModified: "2026-12-25",
    changeFrequency: "monthly",
    priority: 0.6,
  },
  {
    path: "/data-usage",
    title: "Data Usage",
    description:
      "How QuoteDesk uses your question and details to build a checked South African comparison, with no account and no phone number required.",
    lastModified: "2026-12-25",
    changeFrequency: "yearly",
    priority: 0.6,
  },
  {
    path: "/privacy",
    title: "Privacy Policy",
    description:
      "What QuoteDesk collects, where your data is kept, how long it is retained, and the privacy choices you have under South African POPIA.",
    lastModified: "2026-12-25",
    changeFrequency: "yearly",
    priority: 0.5,
  },
  {
    path: "/accessibility",
    title: "Accessibility",
    description:
      "Accessibility features QuoteDesk supports, including keyboard use, screen readers, large text and high contrast, and what is still being tested.",
    lastModified: "2026-12-25",
    changeFrequency: "yearly",
    priority: 0.5,
  },
];

/**
 * Builds the complete metadata export for an indexable page: canonical URL,
 * search description, Open Graph card and Twitter card all from one entry.
 */
export function pageMetadata(path: string): Metadata {
  const route = SEO_ROUTES.find((entry) => entry.path === path);
  if (!route) {
    throw new Error(`Unknown SEO route: ${path}`);
  }
  const socialTitle = `${route.title}: ${SITE_NAME}`;
  return {
    title: route.title,
    description: route.description,
    alternates: { canonical: route.path },
    openGraph: {
      type: "website",
      locale: "en_ZA",
      url: route.path,
      siteName: SITE_NAME,
      title: socialTitle,
      description: route.description,
      images: [{ ...OG_IMAGE }],
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description: route.description,
      images: [{ ...OG_IMAGE }],
    },
  };
}
