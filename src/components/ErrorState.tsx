"use client";

import { ArrowClockwise } from "@phosphor-icons/react/dist/csr/ArrowClockwise";
import { WarningCircle } from "@phosphor-icons/react/dist/csr/WarningCircle";
import { motion } from "motion/react";
import { Button } from "@/components/ui/Button";
import { duration, ease } from "@/lib/motion";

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
      transition={{ duration: duration.short, ease: ease.out }}
      className="flex flex-col gap-3"
    >
      <div className="flex flex-col gap-2">
        <p className="flex items-center gap-2 font-sans text-title-2 font-semibold text-ink">
          <WarningCircle aria-hidden className="size-5 text-warn" weight="fill" />
          {offline ? "Connection lost" : "Comparison stopped"}
        </p>

        <div className="flex flex-col gap-1.5">
          <p className="max-w-narrow text-body text-ink-muted">
            {offline ? "Reconnect to continue. Your unfinished comparison was not saved." : message}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <Button
          onClick={onRetry}
          loading={retrying}
          icon={<ArrowClockwise aria-hidden className="size-4" />}
          className="min-w-[8.5rem]"
        >
          {retrying ? "Retrying comparison…" : "Retry comparison"}
        </Button>
        {onStartOver && (
          <Button variant="secondary" onClick={onStartOver}>
            Start a new comparison
          </Button>
        )}
      </div>
    </motion.div>
  );
}
