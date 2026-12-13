"use client";

import { WarningCircle } from "@phosphor-icons/react";
import { motion, useReducedMotion } from "motion/react";
import { useDeckEntranceDelay, useDeckLayoutTransitions } from "@/components/deck-context";
import { keepMoneyTogether } from "@/lib/keep-money";
import {
  cardEntranceAnimate,
  cardEntranceInitial,
  cardEntranceTransition,
  cardExit,
} from "@/lib/motion";

/**
 * A tool's own assumptions and caveats, copied verbatim into the open. The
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
  const reduce = useReducedMotion();
  const arriveDelay = useDeckEntranceDelay();
  // Wide-grid filtering/reordering glides this card; see OfferCardShell.
  const wideGrid = useDeckLayoutTransitions();
  const layoutTransitions = wideGrid && !reduce;
  if (items.length === 0) return null;
  return (
    <motion.article
      data-surface="card"
      data-entrance-delay={arriveDelay}
      layout={layoutTransitions}
      exit={wideGrid ? cardExit(reduce) : undefined}
      initial={cardEntranceInitial(reduce)}
      animate={cardEntranceAnimate(reduce)}
      transition={cardEntranceTransition(arriveDelay, reduce, layoutTransitions)}
      className="squircle flex flex-col gap-3 rounded-card border border-line bg-shell px-5 py-4 shadow-rest"
    >
      <div>
        <p className="flex items-center gap-1.5 text-caption font-semibold leading-none text-warn">
          <WarningCircle aria-hidden className="size-3.5 shrink-0" weight="fill" />
          {title}
        </p>
        <ul className="mt-3 flex list-disc flex-col gap-1.5 pl-5 text-callout text-ink">
          {items.map((item, index) => (
            <li key={index} className="text-pretty">
              {keepMoneyTogether(item)}
            </li>
          ))}
        </ul>
      </div>
    </motion.article>
  );
}
