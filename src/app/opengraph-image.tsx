<<<<<<< HEAD
import { OG_ALT, renderSocialCard } from "@/lib/og-card";

export const alt = OG_ALT;
=======
import { renderSocialCard } from "@/lib/og-card";
import { OG_IMAGE } from "@/lib/seo";

export const alt = OG_IMAGE.alt;
>>>>>>> 87be67a58227ab325a7685cde510bcc2f25ed8e0
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Shared OpenGraph preview card rendered locally with zero fetched assets. */
export default function Image() {
  return renderSocialCard();
}
