import Link from "next/link";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { Brand } from "@/components/brand";
import { AppearanceControl } from "./appearance-control";

const LINKS = [
  { label: "Open the desk", href: "/quote" },
  { label: "The receipt", href: "#receipt" },
  { label: "Questions", href: "#questions" },
];

/** Footer: the last word, the rate-table year, the appearance control. */
export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-canvas-deep/50">
      <div className="mx-auto w-full max-w-6xl px-5 py-12 sm:px-8">
        <div className="flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <Brand />
            <p className="mt-3 max-w-[38ch] text-footnote leading-relaxed text-ink-muted">
              One sentence in, a checked comparison out. No broker is contacted unless you ask for a callback.
            </p>
            <p className="mt-3 flex items-center gap-1.5 text-caption text-ink-subtle">
              <span aria-hidden className="size-1.5 rounded-full bg-verify" />
              Indicative 2025 rate tables
            </p>
          </div>

          <div className="flex flex-col gap-4 sm:items-end">
            <nav aria-label="Footer">
              <ul className="flex flex-wrap gap-x-5 gap-y-2">
                {LINKS.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="inline-flex min-h-11 items-center text-footnote text-ink-muted transition-colors duration-short hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
            <AppearanceControl />
            <Link
              href="/quote"
              className="inline-flex min-h-11 items-center gap-1.5 text-footnote font-semibold text-ink underline decoration-line-strong underline-offset-4 transition-colors hover:text-accent hover:decoration-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Compare something now
              <ArrowUpRight aria-hidden className="size-3.5" weight="bold" />
            </Link>
          </div>
        </div>

        <p className="mt-10 max-w-[72ch] border-t border-line pt-6 text-caption leading-relaxed text-ink-subtle">
          True Quote compares indicative 2025 rate tables. It is not a financial services provider,
          insurer or credit provider. Figures are not an offer of cover or credit. Final premiums and
          rates depend on the provider&apos;s underwriting, your credit profile and an affordability
          assessment under the National Credit Act. Medical scheme options are subject to the scheme&apos;s
          registered rules, waiting periods and benefit limits.
        </p>
        <p className="mt-4 text-caption text-ink-subtle">© True Quote · Made for South Africa</p>
      </div>
    </footer>
  );
}
