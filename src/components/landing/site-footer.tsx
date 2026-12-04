import Link from "next/link";
import { ArrowUp, ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { Brand } from "@/components/brand";
import { CATEGORY_PROMPTS } from "@/lib/landing";

const COMPARE_LINKS = [
  { label: "Medical aid", prompt: CATEGORY_PROMPTS.medical },
  { label: "Car and home", prompt: CATEGORY_PROMPTS.car },
  { label: "Personal loans", prompt: CATEGORY_PROMPTS.credit },
  { label: "Whole household", prompt: CATEGORY_PROMPTS.household },
];

const APP_LINKS = [
  { label: "How it works", href: "#how" },
  { label: "The receipt", href: "#receipt" },
  { label: "What we compare", href: "#cover" },
  { label: "Questions", href: "#questions" },
];

export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden border-t border-line bg-[#f1ede4]">
      <div className="mx-auto max-w-[1220px] px-5 pb-10 pt-16 sm:px-8 sm:pt-20">
        <div className="grid gap-12 lg:grid-cols-[1.1fr_1.4fr] lg:gap-20">
          <div>
            <Brand />
            <p className="mt-5 max-w-[330px] text-body leading-relaxed text-ink-muted">
              A quote agent for South Africa. One sentence in, a checked comparison out, with the
              rate-table line behind every rand.
            </p>
            <Link
              href="/quote"
              className="group mt-7 inline-flex h-11 items-center gap-2 rounded-full bg-ink px-4 text-control font-semibold text-white transition-[transform,background-color] duration-200 hover:-translate-y-px hover:bg-black"
            >
              Start a comparison
              <ArrowUpRight className="size-3.5 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" weight="bold" aria-hidden />
            </Link>
            <p className="mt-8 flex items-center gap-2 font-mono text-[0.68rem] uppercase tracking-[0.1em] text-ink-muted">
              <span className="size-1.5 rounded-full bg-verify" aria-hidden />
              2025 rate tables · 13 providers · Indicative
            </p>
          </div>

          <div className="grid grid-cols-1 gap-10 sm:grid-cols-3 sm:gap-8">
            <nav aria-label="Compare">
              <h2 className="font-mono text-[0.62rem] uppercase tracking-[0.12em] text-ink-muted">
                Compare
              </h2>
              <ul className="mt-4 space-y-1">
                {COMPARE_LINKS.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={"/quote?q=" + encodeURIComponent(link.prompt)}
                      className="inline-flex min-h-11 items-center text-control text-ink-muted transition-colors hover:text-ink"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <nav aria-label="The app">
              <h2 className="font-mono text-[0.62rem] uppercase tracking-[0.12em] text-ink-muted">
                The app
              </h2>
              <ul className="mt-4 space-y-1">
                {APP_LINKS.map((link) => (
                  <li key={link.label}>
                    <a
                      href={link.href}
                      className="inline-flex min-h-11 items-center text-control text-ink-muted transition-colors hover:text-ink"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
                <li>
                  <Link href="/quote" className="inline-flex min-h-11 items-center text-control font-medium text-ink transition-colors hover:text-accent">
                    Open the app
                  </Link>
                </li>
              </ul>
            </nav>

            <nav aria-label="The fine print">
              <h2 className="font-mono text-[0.62rem] uppercase tracking-[0.12em] text-ink-muted">
                The fine print
              </h2>
              <ul className="mt-4 space-y-1">
                <li>
                  <a href="#receipt" className="inline-flex min-h-11 items-center text-control text-ink-muted transition-colors hover:text-ink">
                    How verification works
                  </a>
                </li>
                <li>
                  <a href="#questions" className="inline-flex min-h-11 items-center text-control text-ink-muted transition-colors hover:text-ink">
                    Rates and assumptions
                  </a>
                </li>
                <li>
                  <a href="#why" className="inline-flex min-h-11 items-center text-control text-ink-muted transition-colors hover:text-ink">
                    Our rules
                  </a>
                </li>
              </ul>
            </nav>
          </div>
        </div>

        <div className="mt-14 border-t border-line-strong/50 pt-6">
          <p className="max-w-[1040px] text-control leading-[1.7] text-ink-muted">
            True Quote compares indicative 2025 rate tables. It is not a financial services provider,
            insurer or credit provider. Figures are not an offer of cover or credit. Final premiums and
            rates depend on the provider’s underwriting, your credit profile and an affordability
            assessment under the National Credit Act. Medical scheme options are subject to the scheme’s
            registered rules, waiting periods and benefit limits. Always read the policy or credit
            agreement before you sign.
          </p>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-line-strong/50 pt-6">
          <p className="text-meta text-ink-muted">© True Quote</p>
          <p className="text-meta text-ink-muted">Made for South Africa. Rates are national.</p>
          <a
            href="#top"
            className="group inline-flex min-h-11 items-center gap-1.5 text-[0.75rem] font-medium text-ink-muted transition-colors hover:text-ink"
          >
            Back to top
            <span className="grid size-6 place-items-center rounded-full border border-line bg-surface transition-transform duration-200 group-hover:-translate-y-0.5">
              <ArrowUp className="size-3" weight="bold" aria-hidden />
            </span>
          </a>
        </div>

      </div>
    </footer>
  );
}
