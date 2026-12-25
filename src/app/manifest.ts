import type { MetadataRoute } from "next";

/**
 * The logo is one mark at two sizes: the 192 tile for a home-screen icon and
 * the 512 tile for install prompts and splash screens.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "QuoteDesk",
    short_name: "QuoteDesk",
    description:
      "Ask once. Compare side by side. South African medical aid, car cover, personal loans and credit cards, with the rate-table line and the catch behind every figure.",
    lang: "en-ZA",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f8f8f5",
    theme_color: "#f8f8f5",
    icons: [
      { src: "/logo-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/logo-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/logo-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/logo-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
