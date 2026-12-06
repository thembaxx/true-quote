"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowUpRight, Moon, Sun } from "@phosphor-icons/react";
import { Brand } from "@/components/brand";
import { useTheme } from "@/lib/theme";

/** A quiet circular switch; the palette change originates from the button. */
function ThemeSwitch() {
  const { resolved, setMode } = useTheme();
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  const dark = mounted && resolved === "dark";
  const label = dark ? "Switch to the light theme" : "Switch to the dark theme";

  function onToggle(event: React.MouseEvent<HTMLButtonElement>) {
    const next = resolved === "dark" ? "light" : "dark";
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const doc = document as Document & {
      startViewTransition?: (update: () => void) => { ready: Promise<void> };
    };
    if (!doc.startViewTransition || reduced) {
      setMode(next);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    const transition = doc.startViewTransition(() => setMode(next));
    transition.ready
      .then(() => {
        document.documentElement.animate(
          { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
          {
            duration: 620,
            easing: "cubic-bezier(.32,.72,0,1)",
            pseudoElement: "::view-transition-new(root)",
          },
        );
      })
      .catch(() => {});
  }

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={label}
      title={label}
      className="inline-grid size-11 shrink-0 place-items-center rounded-full border border-line bg-surface text-ink-muted transition-[color,background-color,border-color,transform] duration-short ease-ui hover:border-accent/50 hover:bg-accent-soft hover:text-accent active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      {mounted && dark ? (
        <Sun aria-hidden className="size-[17px]" />
      ) : (
        <Moon aria-hidden className="size-[17px]" />
      )}
    </button>
  );
}

/** Landing header. One brand, one appearance switch, one way into the desk. */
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
      className={`sticky top-0 z-40 border-b bg-canvas/85 backdrop-blur-xl transition-colors duration-short ${
        scrolled ? "border-line" : "border-transparent"
      }`}
    >
      <div className="mx-auto flex h-[58px] w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-8">
        <Link
          href="/"
          aria-label="True Quote home"
          className="inline-flex min-h-11 items-center rounded-control focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
        >
          <Brand />
        </Link>
        <div className="flex items-center gap-2">
          <div className="max-[379px]:hidden">
            <ThemeSwitch />
          </div>
          <Link
            href="/quote"
            className="group inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-surface px-4 text-footnote font-semibold text-ink transition-[background-color,border-color,transform] duration-short hover:border-accent/50 hover:bg-accent-soft active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Open desk
            <ArrowUpRight
              aria-hidden
              className="size-3.5 text-accent transition-transform duration-short group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              weight="bold"
            />
          </Link>
        </div>
      </div>
    </header>
  );
}
