import type { MetadataRoute } from "next";
import { BRAND_COLORS } from "@/lib/brand-mark";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site";

/**
 * The logo is one mark at two sizes: the 192 tile for a home-screen icon and
 * the 512 tile for install prompts and splash screens. Colours mirror the
 * root viewport themeColor and warm paper canvas.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: SITE_NAME,
    short_name: SITE_NAME,
    description: SITE_DESCRIPTION,
    lang: "en-ZA",
    start_url: "/app",
    scope: "/",
    display: "standalone",
    categories: ["finance", "utilities"],
    background_color: BRAND_COLORS.lightGround,
    theme_color: BRAND_COLORS.lightGround,
    icons: [
      { src: "/logo-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/logo-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/logo-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/logo-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      {
        name: "Check 2027 renewal",
        short_name: "Renewal",
        description: "Check your medical aid renewal against published 2027 tables.",
        url: "/renewal",
      },
      {
        name: "Compare medical aid",
        short_name: "Medical aid",
        description: "Start a medical aid comparison on QuoteDesk.",
        url: "/app?q=Compare%20medical%20aid%20plans",
      },
      {
        name: "Compare car cover",
        short_name: "Car cover",
        description: "Compare car insurance options and excesses.",
        url: "/app?q=Compare%20car%20cover",
      },
      {
        name: "How QuoteDesk works",
        short_name: "Help",
        description: "Read where prices come from and what shortlisting does.",
        url: "/help",
      },
    ],
  };
}
