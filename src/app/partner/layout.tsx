import type { Metadata } from "next";
import type { ReactNode } from "react";
import { OG_IMAGE } from "@/lib/seo";
import { SITE_NAME } from "@/lib/site";

/** Shared rooms are never indexable, but retain a useful link preview. */
export const metadata: Metadata = {
  title: "Shared comparison",
  description: `A shared read-only or advisor comparison view on ${SITE_NAME}.`,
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
    locale: "en_ZA",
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
