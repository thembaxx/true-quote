"use client";

import { useEffect, useRef, type ReactNode } from "react";
import {
  motion,
  useDragControls,
  useMotionValue,
  useTransform,
  type PanInfo,
} from "motion/react";

const SPRING = { type: "spring", stiffness: 420, damping: 42, mass: 0.9 } as const;
const FADE = { duration: 0.18, ease: "easeOut" } as const;
// Exits run quicker than the entrance spring so dismissal feels immediate.
const EXIT = { duration: 0.22, ease: [0.32, 0.72, 0, 1] } as const;
const DISMISS_OFFSET_PX = 120;
const DISMISS_VELOCITY_PX_S = 500;

/**
 * Modal sheet that rises from the bottom edge on phones and centres on larger screens.
 * Dragging the handle down past the threshold, or flicking it, dismisses it.
 * The sheet enters and exits on the same axis, so the dismiss gesture is discoverable.
 */
export function BottomSheet({
  labelledBy,
  onClose,
  children,
}: {
  labelledBy: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const dragY = useMotionValue(0);
  const scrimOpacity = useTransform(dragY, [0, 320], [1, 0.2]);
  const dragControls = useDragControls();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    // Focus the sheet itself, not its first button: the focus ring belongs to the keyboard,
    // not to a sheet that opened by tap.
    panelRef.current?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const handleDragEnd = (_: PointerEvent, info: PanInfo) => {
    if (info.offset.y > DISMISS_OFFSET_PX || info.velocity.y > DISMISS_VELOCITY_PX_S) {
      onClose();
    }
  };

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={FADE}
    >
      <motion.div
        aria-hidden
        onClick={onClose}
        style={{ opacity: scrimOpacity }}
        className="absolute inset-0 bg-ink/40"
      />
      <motion.div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        aria-labelledby={labelledBy}
        style={{ y: dragY }}
        drag="y"
        dragControls={dragControls}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 1 }}
        dragMomentum={false}
        onDragEnd={handleDragEnd}
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%", transition: EXIT }}
        transition={SPRING}
        className="relative w-full max-w-md rounded-t-xl border border-line bg-surface px-6 pb-6 pt-0 text-ink shadow-2xl outline-none sm:rounded-xl sm:pt-6"
      >
        <div
          aria-hidden
          onPointerDown={(e) => dragControls.start(e)}
          className="mx-auto mb-1 flex h-11 w-full touch-none cursor-grab items-center justify-center active:cursor-grabbing sm:hidden"
        >
          <span className="h-1.5 w-10 rounded-full bg-line" />
        </div>
        {children}
      </motion.div>
    </motion.div>
  );
}
