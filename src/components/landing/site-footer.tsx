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

const DETAIL_LINKS = [
  { label: "How a quote is checked", href: "#receipt" },
  { label: "What the rates include", href: "#cover" },
  { label: "Rates and assumptions", href: "#questions" },
  { label: "Our comparison rules", href: "#why" },
];

export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden border-t border-line bg-[#f1ede4]">
      <div className="mx-auto max-w-[1220px] px-5 pb-10 pt-16 sm:px-8 sm:pt-20">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:items-end lg:gap-20">
          <div>
            <Brand />
            <p className="mt-5 max-w-[360px] text-body leading-relaxed text-ink-muted">
              One sentence in, a checked comparison out, with the rate-table line behind every rand.
            </p>
            <Link
              href="/quote"
              className="group mt-7 inline-flex h-11 items-center gap-2 rounded-full bg-ink px-4 text-control font-semibold text-white transition-colors duration-200 hover:bg-black"
            >
              Start a live comparison
              <ArrowUpRight
                className="size-3.5 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                weight="bold"
                aria-hidden
              />
            </Link>
          </div>

          <nav aria-label="Footer" className="border-y border-line-strong/50">
            <div className="grid divide-y divide-line-strong/50 sm:grid-cols-2 sm:divide-x sm:divide-y-0">
              <div className="py-5 sm:pr-8">
                <h2 className="font-mono text-[0.62rem] uppercase tracking-[0.12em] text-ink-subtle">
                  Compare
                </h2>
                <ul className="mt-3 grid grid-cols-2 gap-x-4">
                  {COMPARE_LINKS.map((link) => (
                    <li key={link.label}>
                      <Link
                        href={"/quote?q=" + encodeURIComponent(link.prompt)}
                        className="inline-flex min-h-10 items-center text-control text-ink-muted transition-colors hover:text-ink"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="py-5 sm:pl-8">
                <h2 className="font-mono text-[0.62rem] uppercase tracking-[0.12em] text-ink-subtle">
                  The details
                </h2>
                <ul className="mt-3 grid grid-cols-2 gap-x-4">
                  {DETAIL_LINKS.map((link) => (
                    <li key={link.label}>
                      <a
                        href={link.href}
                        className="inline-flex min-h-10 items-center text-control text-ink-muted transition-colors hover:text-ink"
                      >
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </nav>
        </div>

        <div className="mt-12 border-t border-line-strong/50 pt-6">
          <p className="max-w-[56rem] text-control leading-[1.7] text-ink-muted">
            True Quote compares indicative 2025 rate tables. It is not a financial services provider,
            insurer or credit provider. Figures are not an offer of cover or credit. Final premiums and
            rates depend on the provider’s underwriting, your credit profile and an affordability
            assessment under the National Credit Act. Medical scheme options are subject to the scheme’s
            registered rules, waiting periods and benefit limits. Always read the policy or credit
            agreement before you sign.
          </p>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-line-strong/50 pt-6">
          <p className="text-meta text-ink-muted">© True Quote · Made for South Africa</p>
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
