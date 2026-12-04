import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "The quote desk",
  description:
    "Ask once. Tru compares medical aid, car cover and personal loans, then shows the rate-table line behind every rand.",
};

export default function QuoteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
