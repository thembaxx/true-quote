"use client";

import { ArrowClockwise, WarningCircle } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { PressButton } from "@/components/ui/PressButton";

const EASE = [0.32, 0.72, 0, 1] as const;

/** A failed turn, framed as something that stopped rather than something that found nothing. */
export function ErrorState({
  message,
  onRetry,
  retrying,
}: {
  message: string;
  onRetry: () => void;
  retrying: boolean;
}) {
  return (
    <motion.div
      role="alert"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: EASE }}
      className="flex flex-col gap-4 rounded-2xl border border-warn/40 bg-warn-soft/70 p-5"
    >
      <span
        aria-hidden
        className="grid size-9 place-items-center rounded-xl border border-warn/50 text-warn"
      >
        <WarningCircle className="size-4" />
      </span>

      <div className="flex flex-col gap-1.5">
        <p className="eyebrow text-warn">Run interrupted</p>
        <p className="text-[1.25rem] font-semibold tracking-[-0.035em] text-ink">That comparison stopped midway</p>
        <p className="max-w-[46ch] text-body text-ink-muted">{message}</p>
      </div>

      <PressButton
        variant="secondary"
        onClick={onRetry}
        disabled={retrying}
        className="self-start"
      >
        <ArrowClockwise
          aria-hidden
          className={retrying ? "size-4 motion-safe:animate-spin" : "size-4"}
        />
        {retrying ? "Retrying" : "Try again"}
      </PressButton>
    </motion.div>
  );
}
