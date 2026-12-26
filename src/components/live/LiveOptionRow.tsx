"use client";

import { useState } from "react";
import { Check } from "@phosphor-icons/react/dist/csr/Check";
import { motion } from "motion/react";
import { Figure } from "@/components/ui/Figure";
import { ProviderTile } from "@/components/ui/ProviderMark";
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
  provider,
}: {
  title: string;
  subtitle: string;
  amount: string;
  amountNote?: string;
  selected: boolean;
  /** Shared by every row in one list so the selection can travel between them. */
  selectionId: string;
  onSelect: () => void;
  /** Drawn as the row's tile; the name still travels in `title` as text. */
  provider?: string;
}) {
  const [keyboardModality, setKeyboardModality] = useState(false);
  return (
    <motion.button
      type="button"
      onClick={onSelect}
      onPointerDownCapture={() => setKeyboardModality(false)}
      onKeyDownCapture={(event) => {
        if (event.key === "Enter" || event.key === " ") setKeyboardModality(true);
      }}
      aria-pressed={selected}
      whileTap={cardPress}
      transition={spring.snappy}
      className="group/row relative flex w-full items-center gap-3 overflow-hidden rounded-row border border-line bg-shell px-3.5 py-3 text-left transition-[border-color,background-color] duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:border-accent/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      {selected && (
        <motion.span
          aria-hidden
          layoutId={selectionId}
          transition={keyboardModality ? { duration: 0 } : spring.snappy}
          className="pointer-events-none absolute inset-0 rounded-row bg-accent-soft/50 ring-1 ring-inset ring-accent/45"
        />
      )}

      {provider && <ProviderTile name={provider} size="md" className="relative" />}
      <span className="relative min-w-0 flex-1">
        <span className="block truncate text-callout font-medium text-ink">{title}</span>
        <span className="block truncate text-footnote text-ink-muted">{subtitle}</span>
      </span>

      <span className="relative shrink-0 text-right">
        <Figure value={amount} size="row" className="justify-end text-ink" />
        {amountNote && <span className="block text-caption text-ink-subtle">{amountNote}</span>}
      </span>

      <span
        aria-hidden
        className={`relative grid size-6 shrink-0 place-items-center rounded-full border transition-colors duration-micro ease-ui ${
          selected
            ? "border-accent-fill bg-accent-fill text-on-accent"
            : "border-line-strong text-transparent [@media(hover:hover)_and_(pointer:fine)]:group-hover/row:border-ink-subtle"
        }`}
      >
        <motion.span
          initial={false}
          animate={{ scale: selected ? 1 : 0.4, opacity: selected ? 1 : 0 }}
          transition={spring.snappy}
        >
          <Check weight="bold" className="size-3" />
        </motion.span>
      </span>
    </motion.button>
  );
}
