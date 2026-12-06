import Link from "next/link";
import { Brand } from "@/components/brand";
import { AppearanceControl } from "./appearance-control";

const LINKS = [
  { label: "The catch", href: "#comparison" },
  { label: "The receipt", href: "#receipt" },
  { label: "Questions", href: "#questions" },
  { label: "Open the desk", href: "/quote" },
];

/** Footer: the last word, the rate-table year, the appearance control. */
export function SiteFooter() {
  return (
    <footer className="bg-canvas">
      <div className="mx-auto w-full max-w-[77rem] px-5 pb-10 pt-14 sm:px-8 sm:pb-12 sm:pt-16">
        <div className="grid gap-12 md:grid-cols-12">
          <div className="md:col-span-6">
            <Brand />
            <p className="mt-4 max-w-[38ch] text-footnote leading-relaxed text-ink-muted">
              One sentence in, a checked comparison out. No broker is contacted unless you ask
              for a callback.
            </p>
            <div className="mt-5 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-subtle">
              <span aria-hidden className="size-1 rounded-full bg-verify" />
              Indicative 2025 rate tables
            </div>
          </div>

          <nav aria-label="Footer" className="md:col-span-3">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-subtle">Read</p>
            <ul className="mt-2 flex flex-col">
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

          <div className="md:col-span-3 md:justify-self-end">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-subtle">
              Appearance
            </p>
            <div className="mt-3">
              <AppearanceControl />
            </div>
          </div>
        </div>

        <div className="mt-14 border-t border-line pt-6">
          <p className="max-w-[92ch] text-[0.8125rem] leading-relaxed text-ink-muted">
            True Quote compares indicative 2025 rate tables. It is not a financial services
            provider, insurer or credit provider. Figures are not an offer of cover or credit.
            Final premiums and rates depend on the provider&apos;s underwriting, your credit
            profile and an affordability assessment under the National Credit Act. Medical scheme
            options are subject to the scheme&apos;s registered rules, waiting periods and benefit
            limits.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 font-mono text-[10px] uppercase tracking-[0.1em] text-ink-subtle">
            <p>© 2026 True Quote · Made for South Africa</p>
            <p>Rates · 2025 tables</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
