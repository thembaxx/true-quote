"use client";

import { Check } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { Figure } from "@/components/ui/Figure";
import { cardPress, spring } from "@/lib/motion";

/** One selectable option in the live comparison list. */
export function LiveOptionRow({
  title,
  subtitle,
  amount,
  amountNote,
  selected,
  selectionId,
  onSelect,
}: {
  title: string;
  subtitle: string;
  amount: string;
  amountNote?: string;
  selected: boolean;
  /** Shared by every row in one list so the selection can travel between them. */
  selectionId: string;
  onSelect: () => void;
}) {
  return (
    <motion.button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      whileTap={cardPress}
      transition={spring.tactile}
      className="group/row relative flex w-full items-center justify-between gap-3 overflow-hidden rounded-card-sm border border-line bg-surface px-4 py-3.5 text-left transition-[border-color,background-color,box-shadow] duration-150 ease-ui hover:border-accent/40 hover:bg-surface-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      {selected && (
        <motion.span
          aria-hidden
          layoutId={selectionId}
          transition={spring.snappy}
          className="pointer-events-none absolute inset-0 rounded-card-sm bg-accent/[0.06] ring-1 ring-inset ring-accent/40"
        />
      )}

      <span className="relative flex min-w-0 items-center gap-2.5">
        <span
          aria-hidden
          className={`grid size-4.5 shrink-0 place-items-center rounded-full border transition-colors duration-150 ${
            selected
              ? "border-accent-fill bg-accent-fill text-on-accent"
              : "border-line-strong text-transparent group-hover/row:border-ink-subtle"
          }`}
        >
          <motion.span
            initial={false}
            animate={{ scale: selected ? 1 : 0.4, opacity: selected ? 1 : 0 }}
            transition={spring.bouncy}
          >
            <Check weight="bold" className="size-2.5" />
          </motion.span>
        </span>
        <span className="min-w-0">
          <span className="block truncate text-callout font-medium text-ink">{title}</span>
          <span className="block truncate text-footnote text-ink-muted">{subtitle}</span>
        </span>
      </span>

      <span className="relative shrink-0 text-right">
        <Figure value={amount} size="row" className="justify-end text-ink" />
        {amountNote && <span className="block text-caption text-ink-subtle">{amountNote}</span>}
      </span>
    </motion.button>
  );
}
