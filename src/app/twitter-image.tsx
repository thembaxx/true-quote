import { OG_ALT, renderSocialCard } from "@/lib/og-card";

export const alt = OG_ALT;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Shared Twitter/X summary_large_image card, matching OpenGraph byte for byte. */
export default function Image() {
  return renderSocialCard();
}
