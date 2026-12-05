import Link from "next/link";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { Brand } from "@/components/brand";

const LINKS = [
  { href: "#how", label: "How it works" },
  { href: "#receipt", label: "The receipt" },
  { href: "#cover", label: "What we compare" },
  { href: "#questions", label: "Questions" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-line/70 bg-canvas">
      <div className="mx-auto flex h-16 max-w-[1220px] items-center justify-between gap-6 px-5 sm:px-8">
        <Link
          href="/"
          aria-label="True Quote home"
          className="inline-flex min-h-11 items-center rounded-lg transition-opacity hover:opacity-80"
        >
          <Brand />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="inline-flex min-h-11 items-center rounded-full px-3.5 text-control font-medium text-ink-muted transition-colors duration-200 hover:bg-ink/[0.045] hover:text-ink"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <Link
          href="/quote"
          className="group inline-flex h-11 items-center gap-2 rounded-full border border-line-strong bg-surface px-4 text-control font-semibold text-ink shadow-[0_1px_2px_rgb(22_21_15/0.04)] transition-[border-color,background-color,transform] duration-200 hover:-translate-y-px hover:border-ink/25 hover:bg-surface"
        >
          <span className="sm:hidden">Compare</span>
          <span className="hidden sm:inline">Compare quotes</span>
          <ArrowUpRight
            aria-hidden
            className="size-4 text-ink-subtle transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink"
            weight="bold"
          />
        </Link>
      </div>
    </header>
  );
}
