import type { MetadataRoute } from "next";

/**
 * The logo is one mark at two sizes: the 192 tile for a home-screen icon and
 * the 512 tile for install prompts and splash screens.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "True Quote — quotes that come with receipts",
    short_name: "True Quote",
    description:
      "Compare South African medical aid, car cover and personal loans, with the rate-table line and the catch behind every figure.",
    lang: "en-ZA",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0f0f0f",
    theme_color: "#0f0f0f",
    icons: [
      { src: "/logo-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/logo-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
