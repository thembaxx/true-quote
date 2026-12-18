import type { ReactNode } from "react";
import "../../.next/elyx-preview.css";

export function QuoteDeskPreviewRoot({
  children,
  colorScheme,
}: {
  children: ReactNode;
  colorScheme: "light" | "dark";
}) {
  return (
    <>
      <style>{`:root { --font-geist-sans: Geist; --font-geist-mono: "Geist Mono"; }`}</style>
      <div lang="en-ZA" data-theme={colorScheme} className="font-sans text-ink antialiased">
        {children}
      </div>
    </>
  );
}
