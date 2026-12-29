import Link from "next/link";

const labels = {
  "/app": "Start a comparison",
  "/help": "How QuoteDesk works",
  "/limits": "What the tables cover",
  "/privacy": "Privacy Policy",
  "/data-usage": "Data Usage",
  "/breach-check": "Breach check",
};

export function RelatedPages({ pages }: { pages: (keyof typeof labels)[] }) {
  return (
    <nav
      aria-label="Related pages"
      className="mt-8 flex flex-col items-start gap-x-6 sm:flex-row sm:flex-wrap"
    >
      {pages.map((href) => (
        <Link
          key={href}
          href={href}
          className="inline-flex min-h-11 max-w-full items-center rounded-mini text-callout font-medium text-link underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {labels[href]}
        </Link>
      ))}
    </nav>
  );
}
