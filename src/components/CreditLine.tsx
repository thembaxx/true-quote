const COPYRIGHT_YEAR = new Date().getFullYear();

/**
 * Quiet bottom credit shared by the entry screen and the legal/help pages:
 * the copyright year, computed so it never goes stale, and a link to the
 * portfolio. The year is carried on a span with suppressHydrationWarning
 * because the prerendered year can differ from the visitor's at the turn
 * of a year.
 */
export function CreditLine({
  tone = "page",
  className = "",
}: {
  tone?: "hero" | "page";
  className?: string;
}) {
  const onHero = tone === "hero";
  return (
    <div
      className={`flex flex-wrap items-center justify-center gap-x-2 text-caption ${
        onHero ? "text-on-hero" : "text-ink-subtle"
      } ${className}`}
    >
      <span suppressHydrationWarning>© {COPYRIGHT_YEAR} QuoteDesk · Built by</span>
      <a
        href="https://themba.dev"
        target="_blank"
        rel="noreferrer"
        aria-label="themba.dev portfolio (opens in a new tab)"
        className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-control px-1 underline-offset-4 transition-[color,transform] duration-link-quick ease-strong-out active:scale-[0.98] [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 ${
          onHero
            ? "text-on-hero focus-visible:outline-canvas"
            : "text-ink focus-visible:outline-accent"
        }`}
      >
        themba.dev
      </a>
    </div>
  );
}
