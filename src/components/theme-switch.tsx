"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "@phosphor-icons/react";
import { useTheme } from "@/lib/theme";

/** A quiet switch; the palette change originates from the button. */
export function ThemeSwitch({ className = "" }: { className?: string }) {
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
      className={`inline-grid size-11 shrink-0 place-items-center rounded-control text-ink-muted transition-colors duration-short ease-ui hover:bg-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${className}`}
    >
      {mounted && dark ? (
        <Sun aria-hidden className="size-[17px]" />
      ) : (
        <Moon aria-hidden className="size-[17px]" />
      )}
    </button>
  );
}
