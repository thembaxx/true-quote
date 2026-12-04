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
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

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
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const bodyOverflow = document.body.style.overflow;
    const bodyPadding = document.body.style.paddingRight;
    // Keep the page from jumping sideways when a desktop scrollbar disappears under the sheet.
    const scrollbar = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = "hidden";
    if (scrollbar > 0) document.body.style.paddingRight = `${scrollbar}px`;

    // Focus the sheet itself, not its first button: the focus ring belongs to the keyboard,
    // not to a sheet that opened by tap.
    panelRef.current?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab" || !panelRef.current) return;

      const focusable = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE),
      ).filter((element) => element.isConnected && element.getClientRects().length > 0);
      if (focusable.length === 0) {
        event.preventDefault();
        panelRef.current.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && (active === first || active === panelRef.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = bodyOverflow;
      document.body.style.paddingRight = bodyPadding;
      previous?.focus();
    };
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
        className="absolute inset-0 bg-ink/45 backdrop-blur-[2px]"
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
        className="relative max-h-[92dvh] w-full max-w-md touch-pan-y overflow-y-auto overscroll-contain rounded-t-sheet border border-line bg-surface px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-0 text-ink shadow-[0_-28px_70px_-32px_rgb(23_22_15/0.55)] outline-none sm:max-h-[min(88dvh,780px)] sm:rounded-sheet sm:px-6 sm:pb-6 sm:pt-6"
      >
        <div
          aria-hidden
          onPointerDown={(event) => dragControls.start(event)}
          className="group/handle sticky top-0 z-10 -mx-5 mb-1 flex h-11 w-[calc(100%+2.5rem)] touch-none cursor-grab items-center justify-center bg-surface/95 backdrop-blur-sm active:cursor-grabbing sm:hidden"
        >
          <span className="h-1.5 w-10 rounded-full bg-line transition-[width,background-color] duration-200 ease-ui group-hover/handle:w-12 group-hover/handle:bg-ink-subtle/60" />
        </div>
        {children}
      </motion.div>
    </motion.div>
  );
}
