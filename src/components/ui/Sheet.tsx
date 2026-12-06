"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "@phosphor-icons/react";
import {
  Dialog,
  DialogBackdrop,
  DialogContent,
  DialogTitle,
} from "@ui-sdk/react/dialog";
import { motion, useDragControls, useMotionValue, useTransform } from "motion/react";
import { DISMISS_OFFSET_PX, DISMISS_VELOCITY_PX_S } from "@/lib/motion";

/**
 * Modal sheet. Rises from the bottom edge on phones and centres on desktop.
 * Behaviour (focus trap, Escape, outside press, focus restore) comes from
 * the ui-sdk dialog; drag-to-dismiss is ours.
 *
 * The sheet enters and exits along its own axis via CSS on the ui-sdk
 * data-starting-style / data-ending-style states, so a drag dismiss and the
 * exit animation agree.
 */
export function Sheet({
  open,
  onClose,
  title,
  children,
  snap = "auto",
}: {
  open: boolean;
  onClose: () => void;
  /** Visible sheet title; also becomes the dialog's accessible name. */
  title: string;
  children: ReactNode;
  /** `auto` fits the content; `tall` fills most of the viewport (what-if). */
  snap?: "auto" | "tall";
}) {
  const dragControls = useDragControls();
  const dragY = useMotionValue(0);
  const scrimOpacity = useTransform(dragY, [0, 320], [1, 0.2]);
  const startedRef = useRef(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const lastScroll = useRef(0);

  // Reset the drag position whenever the sheet opens fresh, and put the reader
  // back where they were if the sheet was dismissed and reopened.
  useEffect(() => {
    if (open && !startedRef.current) {
      startedRef.current = true;
      dragY.set(0);
      const frame = window.requestAnimationFrame(() => {
        if (scrollRef.current) scrollRef.current.scrollTop = lastScroll.current;
      });
      return () => window.cancelAnimationFrame(frame);
    }
    if (!open) startedRef.current = false;
  }, [open, dragY]);

  const handleDragEnd = (_: unknown, info: { offset: { y: number }; velocity: { y: number } }) => {
    if (info.offset.y > DISMISS_OFFSET_PX || info.velocity.y > DISMISS_VELOCITY_PX_S) {
      onClose();
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (!next ? onClose() : undefined)}>
      <DialogBackdrop className="group fixed inset-0 z-50">
        <motion.div
          aria-hidden
          style={{ opacity: scrimOpacity }}
          className="absolute inset-0 bg-black/55 transition-opacity duration-short ease-inout group-data-[starting-style]:opacity-0 group-data-[ending-style]:opacity-0"
        />
      </DialogBackdrop>
      <DialogContent
        initialFocus="content"
        style={{ outline: "none" }}
        className="fixed inset-x-0 bottom-0 top-auto z-50 mx-auto my-0 flex w-full max-w-[600px] flex-col border-0 bg-transparent p-0 shadow-none outline-none outline-transparent sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 sm:px-4"
        data-snap={snap}
      >
        <motion.div
          role="presentation"
          style={{ y: dragY }}
          drag="y"
          dragControls={dragControls}
          dragListener={false}
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={{ top: 0, bottom: 0.6 }}
          dragMomentum={false}
          onDragEnd={handleDragEnd}
          className={`flex max-h-[92dvh] flex-col overflow-hidden overscroll-contain rounded-t-sheet border border-line bg-surface text-ink shadow-overlay transition-[translate,scale,opacity] duration-200 ease-inout sm:rounded-sheet data-[starting-style]:translate-y-full data-[ending-style]:translate-y-full sm:data-[starting-style]:translate-y-0 sm:data-[starting-style]:scale-[0.96] sm:data-[starting-style]:opacity-0 sm:data-[ending-style]:translate-y-0 sm:data-[ending-style]:scale-[0.96] sm:data-[ending-style]:opacity-0 ${
            snap === "tall" ? "sm:max-h-[min(88dvh,780px)]" : "sm:max-h-[min(88dvh,720px)]"
          }`}
        >
          {/* Drag handle. Pointer-only affordance; keyboard closes with Escape. */}
          <div
            aria-hidden
            onPointerDown={(event) => dragControls.start(event)}
            className="flex h-11 shrink-0 touch-none cursor-grab items-center justify-center active:cursor-grabbing sm:hidden"
          >
            <span className="h-1.5 w-10 rounded-full bg-line-strong/70" />
          </div>

          <div
            ref={scrollRef}
            onScroll={(event) => {
              lastScroll.current = event.currentTarget.scrollTop;
            }}
            className="min-h-0 flex-1 overflow-y-auto px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-6"
            data-sheet-scroll=""
          >
            <div className="sticky top-0 z-10 -mx-5 flex items-center justify-between gap-3 border-b border-line bg-surface px-5 py-2.5 sm:-mx-6 sm:px-6">
              <DialogTitle className="text-title-3 font-semibold text-ink">{title}</DialogTitle>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="-mr-2 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors duration-short hover:bg-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <X aria-hidden className="size-5" />
              </button>
            </div>
            <div className="pt-4">{children}</div>
          </div>
        </motion.div>
      </DialogContent>
    </Dialog>
  );
}