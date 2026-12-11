"use client";

import { WarningCircle } from "@phosphor-icons/react";
import { motion, useReducedMotion } from "motion/react";
import { useDeckEntranceDelay } from "@/components/deck-context";
import { keepMoneyTogether } from "@/lib/keep-money";
import {
  cardEntranceAnimate,
  cardEntranceInitial,
  cardEntranceTransition,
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
  if (items.length === 0) return null;
  return (
    <motion.article
      data-surface="card"
      data-entrance-delay={arriveDelay}
      initial={cardEntranceInitial(reduce)}
      animate={cardEntranceAnimate(reduce)}
      transition={cardEntranceTransition(arriveDelay, reduce)}
      className="squircle flex flex-col gap-3 rounded-card border border-line bg-shell p-4 shadow-rest"
    >
      <div>
        <p className="flex items-center gap-1.5 text-caption font-semibold leading-none text-warn">
          <WarningCircle aria-hidden className="size-3.5 shrink-0" weight="fill" />
          {title}
        </p>
        <ul className="mt-2.5 flex list-disc flex-col gap-1.5 pl-5 text-callout text-ink">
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
