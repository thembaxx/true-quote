import type { ReactNode } from "react";
import Link from "next/link";
// Server component: Phosphor's ssr entry (the main entry's createContext is client-only).
import { ArrowLeft, CaretRight } from "@phosphor-icons/react/ssr";
import { CreditLine } from "@/components/CreditLine";

export interface LegalTocItem {
  id: string;
  label: string;
}

export interface LegalTerm {
  term: string;
  definition: string;
}

/**
 * Shared shell for the legal pages: one readable column, a way back to the desk,
 * a numbered contents nav with anchor links, an optional defined-terms glossary
 * (Link privacy-page pattern, research doc 08 §4), and typography for plain
 * prose written as children. Section headings in children carry the matching
 * `id`s from `toc`.
 */
export function LegalPage({
  title,
  updated,
  intro,
  toc,
  terms,
  children,
}: {
  title: string;
  updated: string;
  intro: string;
  toc?: readonly LegalTocItem[];
  terms?: readonly LegalTerm[];
  children: ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-page text-ink">
      <main
        id="start"
        tabIndex={-1}
        className="mx-auto w-full max-w-[48rem] px-5 pb-20 pt-8 sm:px-8 sm:pt-10"
      >
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-control text-footnote font-medium text-ink-muted underline-offset-4 transition-colors duration-short ease-ui active:bg-inset active:text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <ArrowLeft aria-hidden className="size-4" weight="bold" />
          Back to the quote desk
        </Link>

        <div aria-hidden className="mt-6 h-1 w-10 rounded-full bg-accent" />
        <h1 className="mt-4 text-balance text-title-1 font-semibold text-ink">{title}</h1>
        <p className="mt-2 text-caption text-ink-subtle">Last updated {updated}</p>
        <p className="mt-5 max-w-wide text-body text-ink-muted">{intro}</p>

        {toc && toc.length > 0 && (
          <nav
            aria-label="Contents"
            className="mt-8 rounded-sheet border border-line/60 bg-shell p-4 shadow-rest"
          >
            <h2 className="text-caption font-semibold text-ink-subtle">Contents</h2>
            <ol className="mt-2 grid gap-x-3 sm:grid-cols-2">
              {toc.map((item, index) => (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    className="flex min-h-11 items-center gap-3 rounded-row px-3 text-callout text-ink transition-colors duration-short ease-ui active:bg-inset [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    <span aria-hidden className="tabular-nums text-caption text-accent">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    {item.label}
                    <CaretRight
                      aria-hidden
                      className="ml-auto size-4 shrink-0 text-ink-subtle"
                      weight="bold"
                    />
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        )}

        {terms && terms.length > 0 && (
          <section aria-labelledby="defined-terms" className="mt-10">
            <h2 id="defined-terms" className="scroll-mt-4 text-title-3 text-ink">
              Defined terms
            </h2>
            <dl className="mt-4 flex flex-col gap-5 border-l-2 border-accent-soft pl-4">
              {terms.map((entry) => (
                <div key={entry.term}>
                  <dt className="font-semibold text-ink">{entry.term}</dt>
                  <dd className="mt-1 max-w-wide text-body text-ink-muted">{entry.definition}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        <div className="mt-8 flex max-w-wide flex-col gap-4 text-body text-ink-muted [&_a]:rounded-mini [&_a]:text-ink [&_a]:underline [&_a]:underline-offset-4 [&_a]:focus-visible:outline-2 [&_a]:focus-visible:outline-offset-2 [&_a]:focus-visible:outline-accent [&_h2]:mt-10 [&_h2]:scroll-mt-4 [&_h2]:border-t [&_h2]:border-line [&_h2]:pt-6 [&_h2]:font-semibold [&_h2]:text-title-2 [&_h2]:text-ink [&_h3]:mt-8 [&_li]:pl-1 [&_strong]:font-bold [&_strong]:text-ink [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-1.5 [&_ul]:pl-5">
          {children}
        </div>

        <nav
          aria-label="Page actions"
          className="mt-10 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-5 text-callout font-medium text-accent"
        >
          <Link className="inline-flex min-h-11 items-center" href="/help">
            Search help
          </Link>
          <a className="inline-flex min-h-11 items-center" href="#start">
            Back to top
          </a>
        </nav>
        <CreditLine className="mt-6" />
      </main>
    </div>
  );
}
