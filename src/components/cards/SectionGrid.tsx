"use client";

import { Children, type ReactNode } from "react";
import { MagnifyingGlass } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { Skeleton } from "@/components/ui/Skeleton";
import { useStreaming } from "@/components/streaming-context";

/** A short hold keeps a completed-but-empty grid from flashing before it settles. */
const EMPTY_STATE_DELAY_S = 0.2;

/**
 * Grid of comparison cards.
 *
 * The cards go straight into the grid, without a wrapper around each one: a repeated
 * $item children is one React element that renders several cards, so wrapping "each
 * child" would stack every card inside a single grid cell. The rise-in stagger lives in
 * CSS on the grid's direct children instead.
 */
export function SectionGrid({
  title,
  subtitle,
  columns,
  children,
}: {
  title: string;
  subtitle?: string;
  columns: number;
  children?: ReactNode;
}) {
  const items = Children.toArray(children);
  const streaming = useStreaming();
  const heading = title.trim();

  return (
    <section
      aria-label={heading || undefined}
      className="section-grid flex w-full scroll-mt-24 flex-col gap-4"
    >
      {heading && (
        <header className="px-1">
          <h2 className="text-[1.35rem] font-semibold tracking-[-0.035em] text-ink">
            {title}
          </h2>
          {subtitle && <p className="mt-1 text-control text-ink-muted">{subtitle}</p>}
        </header>
      )}

      {items.length === 0 && streaming ? (
        <div aria-hidden className="grid gap-4 md:grid-cols-2">
          {[0, 1].map((index) => (
            <div
              key={index}
              className="flex min-h-[240px] flex-col gap-4 rounded-[1.35rem] border border-line bg-surface p-5"
            >
              <Skeleton className="h-2.5 w-24" />
              <Skeleton className="h-5 w-3/5" />
              <Skeleton className="h-9 w-2/5" />
              <div className="flex flex-col gap-2">
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-4/5" />
              </div>
              <Skeleton className="mt-auto h-16 w-full rounded-xl" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: EMPTY_STATE_DELAY_S, duration: 0.35, ease: [0.32, 0.72, 0, 1] }}
          className="flex flex-col items-start gap-3 rounded-[1.35rem] border border-dashed border-line-strong bg-muted/40 p-5"
        >
          <span
            aria-hidden
            className="grid size-10 place-items-center rounded-control bg-accent/10 text-accent"
          >
            <MagnifyingGlass className="size-5" />
          </span>
          <div className="flex flex-col gap-1">
            <p className="text-title font-semibold text-ink">Nothing matched in this range</p>
            <p className="max-w-[44ch] text-body text-ink-muted">
              Widen the budget or ask again below and the options fill in. Nothing sits behind a paywall.
            </p>
          </div>
        </motion.div>
      ) : (
        // On a phone this grid is a horizontal scroller with no focusable cards in it, so
        // it takes focus itself: arrow keys then scroll it, where a pointer would swipe.
        <div
          className="result-grid rounded-[1.35rem] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
          data-columns={columns}
          tabIndex={0}
          role="group"
          aria-label={heading || "Comparison options"}
        >
          {children}
        </div>
      )}
    </section>
  );
}
