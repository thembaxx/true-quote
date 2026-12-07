"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { press, spring } from "@/lib/motion";
import { useTheme } from "@/lib/theme";

/** A crisp physical switch; the palette change radiates from the button coordinates. */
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
    <motion.button
      type="button"
      onClick={onToggle}
      aria-label={label}
      title={label}
      whileTap={press}
      transition={spring.snappy}
      className={`inline-grid size-11 shrink-0 place-items-center overflow-hidden rounded-control text-ink-muted transition-colors duration-short ease-ui hover:bg-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${className}`}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        {mounted && dark ? (
          <motion.span
            key="sun"
            initial={{ opacity: 0, rotate: -45, scale: 0.7 }}
            animate={{ opacity: 1, rotate: 0, scale: 1 }}
            exit={{ opacity: 0, rotate: 45, scale: 0.7 }}
            transition={spring.snappy}
            className="grid place-items-center"
          >
            <Sun aria-hidden className="size-[18px]" weight="duotone" />
          </motion.span>
        ) : (
          <motion.span
            key="moon"
            initial={{ opacity: 0, rotate: 45, scale: 0.7 }}
            animate={{ opacity: 1, rotate: 0, scale: 1 }}
            exit={{ opacity: 0, rotate: -45, scale: 0.7 }}
            transition={spring.snappy}
            className="grid place-items-center"
          >
            <Moon aria-hidden className="size-[18px]" weight="duotone" />
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}
