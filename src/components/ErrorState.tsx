"use client";

import { ArrowClockwise, WarningCircle } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { Button } from "@/components/ui/Button";
import { ease } from "@/lib/motion";

/** A failed turn, framed as something that stopped rather than something that found nothing. */
export function ErrorState({
  message,
  onRetry,
  retrying,
  onStartOver,
  offline = false,
}: {
  message: string;
  onRetry: () => void;
  retrying: boolean;
  onStartOver?: () => void;
  offline?: boolean;
}) {
  return (
    <motion.div
      role="alert"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: ease.out }}
      className="squircle flex flex-col gap-3 rounded-sheet border border-warn/30 bg-shell p-3 shadow-link-widget"
    >
      <div className="flex flex-col gap-3 rounded-row bg-warn-soft/45 px-4 py-4">
        <span className="flex items-center gap-2 text-caption font-semibold text-warn">
          <WarningCircle aria-hidden className="size-3.5" weight="fill" />
          {offline ? "No connection" : "Run interrupted"}
        </span>

        <div className="flex flex-col gap-1.5">
          <p className="font-sans text-[1.5rem] font-semibold leading-tight tracking-[-0.02em] text-ink">
            {offline ? "The connection was lost" : "That comparison stopped midway"}
          </p>
          <p className="max-w-[46ch] text-body leading-relaxed text-ink-muted">
            {offline
              ? "Reconnect, then try again. Nothing from the unfinished comparison was saved, and none of it can be shortlisted."
              : message}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 px-1 pb-1">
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
