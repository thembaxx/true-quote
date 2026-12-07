"use client";

import { useId } from "react";
import { Check } from "@phosphor-icons/react";
import { motion } from "motion/react";

const SPRING = { type: "spring", stiffness: 480, damping: 32, mass: 0.6 } as const;

/** A quiet physical switch: the track inks in, the thumb settles with one small spring. */
export function Switch({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
}) {
  const labelId = useId();
  const descriptionId = useId();

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelId}
      aria-describedby={description ? descriptionId : undefined}
      onClick={() => onChange(!checked)}
      className="group/switch flex min-h-11 w-full items-center gap-3 rounded-control text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
    >
      <motion.span
        aria-hidden
        animate={{ backgroundColor: checked ? "var(--color-accent)" : "var(--color-muted)" }}
        transition={{ duration: 0.18 }}
        className={`relative inline-flex h-6 w-10 shrink-0 items-center rounded-full border transition-colors duration-200 ease-ui ${
          checked ? "border-accent" : "border-line group-hover/switch:border-ink-subtle/60"
        }`}
      >
        <motion.span
          animate={{ x: checked ? 18 : 2 }}
          transition={SPRING}
          className="grid size-[18px] place-items-center rounded-full bg-surface-raised shadow-[0_1px_3px_rgb(23_22_15/0.25)]"
        >
          <motion.span
            animate={{ opacity: checked ? 1 : 0, scale: checked ? 1 : 0.4 }}
            transition={{ duration: 0.16 }}
          >
            <Check weight="bold" className="size-2.5 text-accent" aria-hidden />
          </motion.span>
        </motion.span>
      </motion.span>
      <span className="min-w-0">
        <span id={labelId} className="block text-control text-ink">
          {label}
        </span>
        {description && (
          <span id={descriptionId} className="mt-0.5 block text-meta text-ink-subtle">
            {description}
          </span>
        )}
      </span>
    </button>
  );
}
