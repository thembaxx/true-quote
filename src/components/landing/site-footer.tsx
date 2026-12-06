import Link from "next/link";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { Brand } from "@/components/brand";
import { AppearanceControl } from "./appearance-control";

const LINKS = [
  { label: "Open the desk", href: "/quote" },
  { label: "A real comparison", href: "#comparison" },
  { label: "The receipt", href: "#receipt" },
  { label: "Questions", href: "#questions" },
];

/** Footer: the last word, the rate-table year, the appearance control. */
export function SiteFooter() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto w-full max-w-6xl px-5 py-12 sm:px-8 sm:py-14">
        <div className="grid gap-10 sm:grid-cols-[1.25fr_1fr]">
          <div>
            <Brand />
            <p className="mt-3 max-w-[40ch] text-footnote leading-relaxed text-ink-muted">
              One sentence in, a checked comparison out. No broker is contacted unless you ask
              for a callback.
            </p>
            <p className="mt-4 flex items-center gap-1.5 text-caption text-ink-subtle">
              <span aria-hidden className="size-1.5 rounded-full bg-verify" />
              Indicative 2025 rate tables
            </p>
            <div className="mt-6">
              <AppearanceControl />
            </div>
          </div>

          <div className="flex flex-col gap-5 sm:items-end">
            <nav aria-label="Footer">
              <ul className="grid grid-cols-2 gap-x-8 gap-y-1 sm:justify-items-end">
                {LINKS.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="inline-flex min-h-11 items-center text-footnote text-ink-muted transition-colors duration-short hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
            <Link
              href="/quote"
              className="group inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-footnote font-semibold text-ink transition-[border-color,background-color] duration-short hover:border-accent/50 hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Compare something now
              <ArrowUpRight
                aria-hidden
                className="size-3.5 text-accent transition-transform duration-short group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                weight="bold"
              />
            </Link>
          </div>
        </div>

        <p className="mt-10 max-w-[78ch] border-t border-line pt-6 text-caption leading-relaxed text-ink-subtle">
          True Quote compares indicative 2025 rate tables. It is not a financial services provider,
          insurer or credit provider. Figures are not an offer of cover or credit. Final premiums
          and rates depend on the provider&apos;s underwriting, your credit profile and an
          affordability assessment under the National Credit Act. Medical scheme options are
          subject to the scheme&apos;s registered rules, waiting periods and benefit limits.
        </p>
        <p className="mt-4 text-caption text-ink-subtle">Â© True Quote Â· Made for South Africa</p>
      </div>
    </footer>
  );
}
