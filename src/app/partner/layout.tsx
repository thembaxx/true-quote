import type { Metadata } from "next";
import type { ReactNode } from "react";
<<<<<<< HEAD
import { OG_IMAGE } from "@/lib/seo";
import { SITE_NAME } from "@/lib/site";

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
=======
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: "Shared comparison",
  description: `A shared read-only or advisor comparison view on ${SITE_NAME}.`,
  robots: {
    index: false,
    follow: false,
    nocache: true,
>>>>>>> 38c9b94e810ea4053f9ffce21f145407b3d28022
    googleBot: {
      index: false,
      follow: false,
    },
  },
<<<<<<< HEAD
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
=======
>>>>>>> 38c9b94e810ea4053f9ffce21f145407b3d28022
};

export default function PartnerLayout({ children }: { children: ReactNode }) {
  return children;
}
