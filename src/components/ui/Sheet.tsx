"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "@phosphor-icons/react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  AnimatePresence,
  animate,
  motion,
  useDragControls,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "motion/react";
import {
  DISMISS_OFFSET_PX,
  DISMISS_VELOCITY_PX_S,
  duration,
  ease,
  press,
  projectMomentum,
  spring,
} from "@/lib/motion";

/**
 * Modal sheet. Rises from the bottom edge on phones and centres on desktop.
 * Behaviour (focus trap, Escape, outside press, focus restore) comes from the
 * Radix dialog; spring entrance/exit and drag-to-dismiss are ours. The top
 * edge takes the oversized 100px mid-card radius on phones, where the drag
 * handle and header inset already sit clear of the arc; centred on desktop
 * it steps down to the sheet radius so the header stays inside the surface.
 * No shadow: the scrim and hairline carry the separation.
 */
export function Sheet({
  open,
  onClose,
  title,
  children,
  snap = "auto",
  hideHeaderTitle = false,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  /** Visible sheet title; also becomes the dialog's accessible name. */
  title: string;
  children: ReactNode;
  /** `auto` fits the content; `tall` fills most of the viewport (what-if). */
  snap?: "auto" | "tall";
  /** Hero sheets (offer detail) name themselves in the content; the title
   * stays as the dialog's accessible name but is not drawn in the header. */
  hideHeaderTitle?: boolean;
  /** Pinned action bar at the sheet's foot, below the scroll area, so the
   * one commit action (Shortlist quote) stays reachable at any scroll depth. */
  footer?: ReactNode;
}) {
  const dragControls = useDragControls();
  const dragY = useMotionValue(0);
  const reduced = useReducedMotion();
  // The sheet may travel all the way off-screen, so the drag itself has no
  // bottom stop; release physics decides whether it returns or leaves.
  const viewportHeight = typeof window === "undefined" ? 800 : window.innerHeight;
  const scrimOpacity = useTransform(dragY, [0, 320], [1, 0.15]);
  const dragScale = useTransform(dragY, [0, 320], [1, 0.965]);
  const startedRef = useRef(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const lastScroll = useRef(0);
  const openerRef = useRef<HTMLElement | null>(null);

  // These sheets are controlled (context state), so no Radix Trigger exists
  // for focus restore to return to: close would drop focus on <body> and a
  // keyboard reader would restart the page. While closed, remember the last
  // control pressed or focused (capture phase, so the click that opens this
  // sheet is recorded before its own handler runs) and restore it on close.
  useEffect(() => {
    if (open) return;
    const remember = (event: Event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const control = target.closest<HTMLElement>(
        "button, a[href], input, select, textarea, [tabindex]",
      );
      if (control) openerRef.current = control;
    };
    document.addEventListener("click", remember, true);
    document.addEventListener("focusin", remember, true);
    return () => {
      document.removeEventListener("click", remember, true);
      document.removeEventListener("focusin", remember, true);
    };
  }, [open]);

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
    const projected = info.offset.y + projectMomentum(info.velocity.y);
    const leaving = projected > DISMISS_OFFSET_PX || info.velocity.y > DISMISS_VELOCITY_PX_S;

    if (reduced) {
      if (leaving) onClose();
      else dragY.set(0);
      return;
    }

    // Hand the finger's velocity to the spring: the sheet continues from where
    // it is and at the speed it was moving, so there is no seam at release.
    animate(dragY, leaving ? viewportHeight : 0, {
      ...spring.gentle,
      velocity: info.velocity.y,
      onComplete: leaving ? onClose : undefined,
    });
  };

  return (
    <Dialog.Root open={open} onOpenChange={(next) => (!next ? onClose() : undefined)}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: duration.short, ease: ease.out }}
                className="fixed inset-0 z-50"
              >
                <motion.div
                  aria-hidden
                  style={{ opacity: scrimOpacity }}
                  data-material="scrim"
                  className="absolute inset-0 bg-scrim backdrop-blur-[6px]"
                />
              </motion.div>
            </Dialog.Overlay>
            <Dialog.Content
              forceMount
              aria-describedby={undefined}
              onCloseAutoFocus={(event) => {
                const opener = openerRef.current;
                if (opener && opener.isConnected) {
                  event.preventDefault();
                  opener.focus();
                }
              }}
              className="fixed inset-x-0 bottom-0 top-auto z-50 mx-auto my-0 flex w-full max-w-[600px] flex-col border-0 bg-transparent p-0 shadow-none outline-none outline-transparent sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 sm:px-4"
              data-snap={snap}
              style={{ outline: "none" }}
            >
              {/* layoutRoot: this subtree lives inside the fixed dialog, so
                  shared-element measurement (the provider tile morphing in
                  from its card) must ignore the page scroll offset. Exit
                  rides the snappy spring: dismissal is read on release,
                  not watched to completion, so it leaves faster than it
                  arrived. */}
              <motion.div
                layoutRoot
                initial={{ opacity: 0, y: 24, scale: 0.975 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 18, scale: 0.98, transition: spring.snappy }}
                transition={spring.gentle}
                className="w-full"
              >
                <motion.div
                  role="presentation"
                  style={{ y: dragY, scale: dragScale }}
                  drag="y"
                  dragControls={dragControls}
                  dragListener={false}
                  dragConstraints={{ top: 0, bottom: viewportHeight }}
                  dragElastic={{ top: 0.3, bottom: 0.55 }}
                  dragMomentum={false}
                  onDragEnd={handleDragEnd}
                  className={`flex max-h-[92dvh] flex-col overflow-hidden overscroll-contain rounded-t-card-mid border border-line bg-shell text-ink shadow-overlay ${
                    snap === "tall" ? "sm:max-h-[min(88dvh,780px)]" : "sm:max-h-[min(88dvh,720px)]"
                  } sm:rounded-sheet`}
                >
                  {/* Drag handle. Pointer-only affordance; keyboard closes with Escape. */}
                  <div
                    aria-hidden
                    onPointerDown={(event) => dragControls.start(event)}
                    className="flex min-h-11 shrink-0 touch-none cursor-grab items-center justify-center active:cursor-grabbing sm:hidden"
                  >
                    <span className="h-1 w-10 rounded-full bg-line-strong" />
                  </div>

                  <div
                    ref={scrollRef}
                    onScroll={(event) => {
                      lastScroll.current = event.currentTarget.scrollTop;
                    }}
                    className="min-h-0 flex-1 overflow-y-auto px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-6"
                    data-sheet-scroll=""
                  >
                    <div
                      data-material="surface"
                      onPointerDown={(event) => {
                        if (window.matchMedia("(max-width: 639.98px)").matches) {
                          dragControls.start(event);
                        }
                      }}
                      className={`sticky top-0 z-10 -mx-5 flex items-center gap-3 bg-shell/95 px-5 py-3 backdrop-blur-sm sm:-mx-6 sm:px-6 ${
                        hideHeaderTitle ? "justify-end" : "justify-between border-b border-line"
                      }`}
                    >
                      <Dialog.Title
                        className={
                          hideHeaderTitle ? "sr-only" : "text-title-3 font-semibold text-ink"
                        }
                      >
                        {title}
                      </Dialog.Title>
                      <Dialog.Close asChild>
                        <motion.button
                          type="button"
                          aria-label="Close"
                          title="Close"
                          whileTap={press}
                          transition={spring.snappy}
                          className="-mr-2 inline-flex size-11 shrink-0 items-center justify-center rounded-control text-ink-muted transition-colors duration-short ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                        >
                          <X aria-hidden className="size-4.5" />
                        </motion.button>
                      </Dialog.Close>
                    </div>
                    <div className={hideHeaderTitle ? "pt-1" : "pt-4"}>{children}</div>
                  </div>
                  {footer && (
                    <div className="shrink-0 border-t border-line bg-shell px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 sm:px-6">
                      {footer}
                    </div>
                  )}
                </motion.div>
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
