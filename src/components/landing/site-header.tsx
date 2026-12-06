"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "@phosphor-icons/react";
import { Brand } from "@/components/brand";
import { ThemeSwitch } from "@/components/theme-switch";

const LINKS = [
  { href: "#comparison", label: "The catch" },
  { href: "#receipt", label: "The receipt" },
  { href: "#questions", label: "Questions" },
];



/** Landing header. The wordmark, three quiet anchors, one way into the desk. */
export function SiteHeader() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 border-b bg-canvas/88 backdrop-blur-xl transition-colors duration-short ${
        scrolled ? "border-line" : "border-transparent"
      }`}
    >
      <div className="mx-auto flex h-[68px] w-full max-w-[77rem] items-center justify-between gap-6 px-5 sm:px-8">
        <Link
          href="/"
          aria-label="True Quote home"
          className="inline-flex min-h-11 items-center rounded-control focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
        >
          <Brand />
        </Link>

        <nav aria-label="Sections" className="hidden items-center gap-7 lg:flex">
          {LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="inline-flex min-h-11 items-center border-b border-transparent text-footnote font-medium text-ink-muted transition-colors duration-short hover:border-line-strong hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-1 sm:gap-2">
          <div className="max-[379px]:hidden">
            <ThemeSwitch />
          </div>
          <Link
            href="/quote"
            className="group inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-control bg-ink px-3.5 text-footnote font-semibold text-canvas transition-[background-color,transform] duration-short hover:bg-accent-deep active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:px-5"
          >
            Open the desk
            <ArrowUpRight
              aria-hidden
              className="size-3.5 transition-transform duration-short group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              weight="bold"
            />
          </Link>
        </div>
      </div>
    </header>
  );
}