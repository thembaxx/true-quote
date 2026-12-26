"use client";

import { CaretDown } from "@phosphor-icons/react/dist/csr/CaretDown";
import { WarningCircle } from "@phosphor-icons/react/dist/csr/WarningCircle";
import { motion } from "motion/react";
import { useDeckEntranceDelay, useDeckLayoutTransitions } from "@/components/deck-context";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { keepMoneyTogether } from "@/lib/keep-money";
import {
  cardEntranceAnimate,
  cardEntranceInitial,
  cardEntranceTransition,
  cardExit,
} from "@/lib/motion";

/**
 * A tool’s assumptions and caveats, copied verbatim. The
 * verifier refuses any item a tool in this turn did not return, so the card
 * can only restate the table's terms, never add new ones.
 */
export function CaveatsCard({
  title = "Worth knowing",
  items,
}: {
  title?: string;
  items: string[];
}) {
  const reduce = useAppReducedMotion();
  const arriveDelay = useDeckEntranceDelay();
  // Wide-grid filtering/reordering glides this card; see OfferCardShell.
  const wideGrid = useDeckLayoutTransitions();
  const layoutTransitions = wideGrid && !reduce;
  if (items.length === 0) return null;
  const long = items.length > 3;
  const list = (rows: string[]) => (
    <ul className="mt-3 flex list-disc flex-col gap-3 pl-5 text-callout text-ink-muted marker:text-ink-subtle">
      {rows.map((item, index) => (
        <li key={index} className="text-pretty">
          {keepMoneyTogether(item)}
        </li>
      ))}
    </ul>
  );
  return (
    <motion.article
      data-surface="card"
      data-entrance-delay={arriveDelay}
      layout={layoutTransitions}
      exit={wideGrid ? cardExit(reduce) : undefined}
      initial={cardEntranceInitial(reduce)}
      animate={cardEntranceAnimate(reduce)}
      transition={cardEntranceTransition(arriveDelay, reduce, layoutTransitions)}
      className="flex max-w-wide flex-col gap-3 rounded-2xl border border-line/70 bg-shell p-4 shadow-rest"
    >
      <div>
        <p className="flex items-center gap-1.5 text-callout font-medium text-ink">
          <WarningCircle aria-hidden className="size-5 shrink-0 text-catch" weight="fill" />
          {title}
        </p>
        {list(long ? items.slice(0, 1) : items)}
        {long && (
          <details className="group mt-1">
            <summary className="flex min-h-11 cursor-pointer items-center gap-2 text-callout font-medium text-ink-muted">
              <span className="group-open:hidden">See {items.length - 1} more assumptions</span>
              <span className="hidden group-open:inline">Show fewer assumptions</span>
              <CaretDown
                aria-hidden
                className="motion-safe:transition-transform group-open:rotate-180"
              />
            </summary>
            {list(items.slice(1))}
          </details>
        )}
      </div>
    </motion.article>
  );
}
