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
      className="flex flex-col gap-4 rounded-xl border border-warn/30 bg-warn/[0.05] p-5"
    >
      <span
        aria-hidden
        className="grid size-10 place-items-center rounded-full bg-warn/10 text-warn"
      >
        <WarningCircle className="size-5" />
      </span>

      <div className="flex flex-col gap-1.5">
        <p className="text-title font-semibold text-ink">That comparison stopped midway</p>
        <p className="max-w-[46ch] text-meta text-ink-muted">{message}</p>
      </div>

      <PressButton
        variant="outline"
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
