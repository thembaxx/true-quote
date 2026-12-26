import type { Metadata } from "next";

export const metadata: Metadata = {
  alternates: { canonical: "/app" },
};

export default function DeskLayout({ children }: { children: React.ReactNode }) {
  return children;
}
