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
      className="flex flex-col gap-4 rounded-card border border-warn/40 bg-warn-soft/70 p-5"
    >
      <span
        aria-hidden
        className="grid size-9 place-items-center rounded-xl border border-warn/50 text-warn"
      >
        <WarningCircle className="size-4" />
      </span>

      <div className="flex flex-col gap-1.5">
        <p className="font-mono text-micro uppercase tracking-[0.12em] text-warn">
          {offline ? "No connection" : "Run interrupted"}
        </p>
        <p className="text-title-3 font-semibold text-ink">
          {offline ? "The connection was lost" : "That comparison stopped midway"}
        </p>
        <p className="max-w-[46ch] text-body leading-relaxed text-ink-muted">
          {offline
            ? "Reconnect, then try again. Nothing from the unfinished comparison was saved, and none of it can be locked."
            : message}
        </p>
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
