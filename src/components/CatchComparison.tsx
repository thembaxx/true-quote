"use client";

import { useState } from "react";
import { CaretDown } from "@phosphor-icons/react/dist/csr/CaretDown";
import { AnimatePresence, motion } from "motion/react";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { ProviderTile } from "@/components/ui/ProviderMark";
import type { InlineOffer } from "@/lib/inline-result";
import { CatchText } from "@/components/ui/CatchText";
import { OfferName } from "@/components/ui/OfferName";
import { duration, ease } from "@/lib/motion";

/**
 * The leading catch of every option on one screen. Built strictly from
 * verified card catches in the same order as the answer; it adds no figure
 * and no ranking of its own.
 */
export function CatchComparison({ offers }: { offers: readonly InlineOffer[] }) {
  const [open, setOpen] = useState(false);
  const reduce = useAppReducedMotion();
  if (offers.length < 2 || offers.some((offer) => !offer.finePrintCatch)) return null;

  return (
    <div data-catch-comparison="" className="w-full text-left">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-control px-1 text-callout font-medium text-ink-muted transition-colors duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <span>Compare catches across all {offers.length} options</span>
        <CaretDown
          aria-hidden
          weight="bold"
          className={`size-4 shrink-0 motion-safe:transition-transform duration-micro ease-ui ${open ? "rotate-180" : ""}`}
        />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.ul
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0 : duration.micro, ease: ease.out }}
            className="quote-conditions mt-1.5 grid divide-y divide-line/70 rounded-2xl bg-inset/80 px-4"
          >
            {offers.map((offer) => (
              <li key={offer.productId} className="flex items-start gap-3 py-3">
                <ProviderTile name={offer.provider} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="text-callout font-semibold text-ink">
                    <OfferName provider={offer.provider} name={offer.name} />
                  </p>
                  <p className="mt-1 text-pretty text-callout text-ink">
                    <CatchText text={offer.finePrintCatch} />
                  </p>
                </div>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
