import type { ReactNode } from "react";
import Link from "next/link";

/**
 * Shared shell for the legal pages: one readable column, a way back to the desk,
 * and typography for plain prose written as children.
 */
export function LegalPage({
  title,
  updated,
  intro,
  children,
}: {
  title: string;
  updated: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto w-full max-w-[52rem] px-5 pb-20 pt-8 sm:px-8 sm:pt-10">
      <Link
        href="/"
        className="inline-flex min-h-11 items-center rounded-control text-footnote font-medium text-ink-muted underline-offset-4 transition-colors duration-short hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        ← Back to the quote desk
      </Link>

      <h1 className="mt-6 text-balance font-serif text-title-2 font-normal tracking-[-0.025em] text-ink">
        {title}
      </h1>
      <p className="mt-2 text-caption text-ink-subtle">Last updated {updated}</p>
      <p className="mt-6 text-body leading-relaxed text-ink-muted">{intro}</p>

      <div className="mt-8 flex flex-col gap-5 text-body leading-relaxed text-ink-muted [&_a]:rounded-[2px] [&_a]:text-ink [&_a]:underline [&_a]:underline-offset-4 [&_a]:focus-visible:outline-2 [&_a]:focus-visible:outline-offset-2 [&_a]:focus-visible:outline-accent [&_h2]:mt-4 [&_h2]:font-serif [&_h2]:text-title-3 [&_h2]:font-normal [&_h2]:text-ink [&_li]:pl-1 [&_strong]:font-semibold [&_strong]:text-ink [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-1.5 [&_ul]:pl-5">
        {children}
      </div>
    </main>
  );
}
