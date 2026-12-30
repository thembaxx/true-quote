import type { MetadataRoute } from "next";
import { BRAND_COLORS } from "@/lib/brand-mark";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site";

/**
 * Installable app manifest. The 192 and 512 tiles cover home-screen icons
 * and install prompts; the maskable pair carries the mark in the central safe
 * circle on a full-bleed ground so Android adaptive icons never clip it.
 * Colours mirror the root viewport themeColor and the light canvas.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: SITE_NAME,
    short_name: SITE_NAME,
    description: SITE_DESCRIPTION,
    lang: "en-ZA",
    dir: "ltr",
    start_url: "/app",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "any",
    categories: ["finance", "utilities"],
    background_color: BRAND_COLORS.lightGround,
    theme_color: BRAND_COLORS.lightGround,
    prefer_related_applications: false,
    icons: [
      { src: "/logo-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/logo-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/logo-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/logo-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    screenshots: [
      {
        src: "/screenshots/home-phone.jpg",
        sizes: "1170x2532",
        type: "image/jpeg",
        form_factor: "narrow",
        label: "QuoteDesk home screen on a phone",
      },
      {
        src: "/screenshots/home-wide.jpg",
        sizes: "1440x900",
        type: "image/jpeg",
        form_factor: "wide",
        label: "QuoteDesk home screen on a desktop",
      },
    ],
    shortcuts: [
      {
        name: "Check 2027 renewal",
        short_name: "Renewal",
        description: "Check your medical aid renewal against published 2027 tables.",
        url: "/renewal",
        icons: [{ src: "/logo-96.png", sizes: "96x96", type: "image/png" }],
      },
      {
        name: "Compare medical aid",
        short_name: "Medical aid",
        description: "Start a medical aid comparison on QuoteDesk.",
        url: "/app?q=Compare%20medical%20aid%20plans",
        icons: [{ src: "/logo-96.png", sizes: "96x96", type: "image/png" }],
      },
      {
        name: "Compare car cover",
        short_name: "Car cover",
        description: "Compare car insurance options and excesses.",
        url: "/app?q=Compare%20car%20cover",
        icons: [{ src: "/logo-96.png", sizes: "96x96", type: "image/png" }],
      },
      {
        name: "How QuoteDesk works",
        short_name: "Help",
        description: "Read where prices come from and what shortlisting does.",
        url: "/help",
        icons: [{ src: "/logo-96.png", sizes: "96x96", type: "image/png" }],
      },
    ],
  };
}
