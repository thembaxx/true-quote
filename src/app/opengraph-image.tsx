<<<<<<< HEAD
import { ImageResponse } from "next/og";
import { OG_IMAGE } from "@/lib/seo";
import { SITE_OPERATOR } from "@/lib/site";

export const alt = OG_IMAGE.alt;
=======
import { OG_ALT, renderSocialCard } from "@/lib/og-card";

export const alt = OG_ALT;
>>>>>>> 38c9b94e810ea4053f9ffce21f145407b3d28022
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Shared OpenGraph preview card rendered locally with zero fetched assets. */
export default function Image() {
  return renderSocialCard();
}
