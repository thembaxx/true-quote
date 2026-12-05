"use client";

import { ArrowClockwise, WarningCircle } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { Button } from "@/components/ui/Button";

const EASE = [0.32, 0.72, 0, 1] as const;

/** A failed turn, framed as something that stopped rather than something that found nothing. */
export function ErrorState({
  message,
  onRetry,
  retrying,
  onStartOver,
}: {
  message: string;
  onRetry: () => void;
  retrying: boolean;
  onStartOver?: () => void;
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

      <div className="flex flex-wrap items-center gap-2.5">
        <Button
          onClick={onRetry}
          loading={retrying}
          icon={<ArrowClockwise aria-hidden className="size-4" />}
          className="min-w-[8.5rem]"
        >
          {retrying ? "Retrying" : "Try again"}
        </Button>
        {onStartOver && (
          <Button variant="secondary" onClick={onStartOver}>
            Start over
          </Button>
        )}
      </div>
    </motion.div>
  );
}
