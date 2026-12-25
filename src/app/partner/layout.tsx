import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: "Shared comparison",
  description: `A shared read-only or advisor comparison view on ${SITE_NAME}.`,
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
    },
  },
};

export default function PartnerLayout({ children }: { children: ReactNode }) {
  return children;
}
