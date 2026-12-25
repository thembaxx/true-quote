import type { Metadata } from "next";
import type { ReactNode } from "react";
import { OG_IMAGE } from "@/lib/seo";
import { SITE_LOCALE, SITE_NAME } from "@/lib/site";

/**
 * Shared comparison rooms carry query/hash state and must not be indexed,
 * but they still need a social card so a link preview shows the desk. Kept
 * in a server layout because the page itself is a client component.
 */
export const metadata: Metadata = {
  title: "Shared comparison",
  description:
    "View a shared QuoteDesk comparison side by side, with the catch shown next to every price.",
  alternates: { canonical: "/partner" },
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
    },
  },
  openGraph: {
    type: "website",
    locale: SITE_LOCALE,
    siteName: SITE_NAME,
    title: `Shared comparison: ${SITE_NAME}`,
    description:
      "View a shared QuoteDesk comparison side by side, with the catch shown next to every price.",
    images: [{ ...OG_IMAGE }],
  },
  twitter: {
    card: "summary_large_image",
    title: `Shared comparison: ${SITE_NAME}`,
    description:
      "View a shared QuoteDesk comparison side by side, with the catch shown next to every price.",
    images: [{ ...OG_IMAGE }],
  },
};

export default function PartnerLayout({ children }: { children: ReactNode }) {
  return children;
}
