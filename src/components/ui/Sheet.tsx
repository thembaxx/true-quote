"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { X } from "@phosphor-icons/react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useReducedMotionConfig,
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

function readScrollEdges(el: HTMLElement): { top: boolean; bottom: boolean } {
  return {
    top: el.scrollTop <= 1,
    bottom: el.scrollTop + el.clientHeight >= el.scrollHeight - 2,
  };
}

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
  returnFocus,
  initialFocus,
  onExitComplete,
  title,
  children,
  snap = "auto",
  hideHeaderTitle = false,
  compactHeader = false,
  sidebar = false,
  wide = false,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  returnFocus?: () => HTMLElement | null;
  /** Focus this control instead of the first tabbable element when opening. */
  initialFocus?: () => HTMLElement | null;
  /** Runs after the exit motion unmounts the dialog, for live-region timing. */
  onExitComplete?: () => void;
  /** Visible sheet title; also becomes the dialog's accessible name. */
  title: string;
  children: ReactNode;
  /** `auto` fits the content; `tall` fills most of the viewport (what-if). */
  snap?: "auto" | "tall" | "full";
  /** Hero sheets (offer detail) name themselves in the content; the title
   * stays as the dialog's accessible name but is not drawn in the header. */
  hideHeaderTitle?: boolean;
  /** Let the sticky title double as the mobile drag handle. */
  compactHeader?: boolean;
  sidebar?: boolean;
  wide?: boolean;
  /** Pinned action bar at the sheet's foot, below the scroll area, so the
   * primary action stays reachable at any scroll depth. */
  footer?: ReactNode;
}) {
  const slideFromSide =
    sidebar && typeof window !== "undefined" && window.matchMedia?.("(min-width: 640px)")?.matches;
  const travel = slideFromSide ? { x: "100%" } : { y: "12%" };
  const gesture = useRef<{
    id: number;
    start: number;
    last: number;
    time: number;
    velocity: number;
  } | null>(null);
  const dragY = useMotionValue(0);
  const reducedConfig = useReducedMotionConfig();
  const reducedMedia = useReducedMotion();
  const reduced = Boolean(reducedConfig || reducedMedia);
  // The sheet may travel all the way off-screen, so the drag itself has no
  // bottom stop; release physics decides whether it returns or leaves.
  const viewportHeight = typeof window === "undefined" ? 800 : window.innerHeight;
  const scrimOpacity = useTransform(dragY, [0, 320], [1, 0.15]);
  const dragScale = useTransform(dragY, [0, 320], [1, 0.965]);
  const startedRef = useRef(false);
  const lastScroll = useRef(0);
  const openerRef = useRef<HTMLElement | null>(null);
  const [scrollEdges, setScrollEdges] = useState({ top: true, bottom: true });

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

  // Reset the drag position whenever the sheet opens fresh. Kept separate from
  // the edge observer so a StrictMode remount still measures the open sheet.
  useEffect(() => {
    if (!open) {
      gesture.current = null;
      startedRef.current = false;
      return;
    }
    if (!startedRef.current) {
      startedRef.current = true;
      dragY.set(0);
    }
  }, [open, dragY]);

  // Put the reader back where they were if the sheet was dismissed and
  // reopened, and track whether more content remains below the fold. The ref
  // callback (not a mount effect) is the hook that sees the scroller: Radix's
  // portal mounts its content one commit after `open` flips, so an effect on
  // `open` alone would run once against a null node.
  const attachScroller = useCallback(
    (el: HTMLDivElement | null) => {
      if (!el || !open) return;
      const syncEdges = () => {
        const next = readScrollEdges(el);
        setScrollEdges((previous) =>
          previous.top === next.top && previous.bottom === next.bottom ? previous : next,
        );
      };
      const frame = window.requestAnimationFrame(() => {
        // Each offer must open on its conditions, even after reading a different offer.
        el.scrollTop = compactHeader ? 0 : lastScroll.current;
        syncEdges();
      });
      const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(syncEdges) : null;
      if (observer) {
        observer.observe(el);
        for (const child of Array.from(el.children)) {
          if (child instanceof Element) observer.observe(child);
        }
      }
      return () => {
        window.cancelAnimationFrame(frame);
        observer?.disconnect();
      };
    },
    [open, compactHeader],
  );

  // Pointer capture keeps the sheet attached even when a fast drag outruns
  // the last painted frame. Measure release from the pointer, not the spring.
  const beginDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (
      !event.isPrimary ||
      event.button !== 0 ||
      (event.target as Element).closest("button,a,input,select,textarea")
    )
      return;
    dragY.stop();
    event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = {
      id: event.pointerId,
      start: event.clientY - dragY.get(),
      last: event.clientY,
      time: event.timeStamp,
      velocity: 0,
    };
  };
  const moveDrag = (event: PointerEvent<HTMLDivElement>) => {
    const current = gesture.current;
    if (!current || event.pointerId !== current.id) return;
    const elapsed = event.timeStamp - current.time;
    if (elapsed >= 8) {
      current.velocity = ((event.clientY - current.last) * 1000) / elapsed;
      current.last = event.clientY;
      current.time = event.timeStamp;
    }
    const offset = event.clientY - current.start;
    dragY.set(offset > 0 ? offset : Math.max(-24, offset * 0.2));
  };
  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    const current = gesture.current;
    if (!current || event.pointerId !== current.id) return;
    gesture.current = null;
    const offset = event.clientY - current.start;
    const velocity =
      event.timeStamp - current.time > 90 ? 0 : Math.max(-2000, Math.min(2000, current.velocity));
    const leaving =
      event.type === "pointerup" &&
      offset > 8 &&
      (offset + projectMomentum(velocity) > DISMISS_OFFSET_PX || velocity > DISMISS_VELOCITY_PX_S);
    if (reduced) {
      if (leaving) onClose();
      else dragY.set(0);
      return;
    }
    animate(dragY, leaving ? viewportHeight : 0, {
      ...spring.gentle,
      velocity,
      onComplete: leaving ? onClose : undefined,
    });
  };

  return (
    <Dialog.Root open={open} onOpenChange={(next) => (!next ? onClose() : undefined)}>
      <AnimatePresence onExitComplete={onExitComplete}>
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
                  className="absolute inset-0 bg-scrim backdrop-blur-sm"
                />
              </motion.div>
            </Dialog.Overlay>
            <Dialog.Content
              forceMount
              aria-describedby={undefined}
              onOpenAutoFocus={(event) => {
                const target = initialFocus?.();
                if (!target) return;
                event.preventDefault();
                target.focus();
              }}
              onCloseAutoFocus={(event) => {
                const opener = returnFocus?.() ?? openerRef.current;
                if (opener && opener.isConnected) {
                  event.preventDefault();
                  opener.focus();
                }
              }}
              className={`fixed inset-x-0 bottom-0 top-auto z-50 mx-auto my-0 flex w-full ${wide ? "max-w-[1056px]" : "max-w-[600px]"} flex-col border-0 bg-transparent p-0 shadow-none outline-none outline-transparent sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 sm:px-4`}
              data-snap={snap}
              data-sidebar={sidebar || undefined}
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
                initial={reduced ? false : { opacity: 0, ...travel }}
                animate={{ opacity: 1, x: "0%", y: "0%" }}
                exit={
                  reduced
                    ? { opacity: 0, transition: { duration: 0 } }
                    : { opacity: 0, ...travel, transition: spring.snappy }
                }
                transition={spring.gentle}
                className="w-full"
              >
                <motion.div
                  role="presentation"
                  style={{ y: dragY, scale: dragScale }}
                  onPointerMove={moveDrag}
                  onPointerUp={endDrag}
                  onPointerCancel={endDrag}
                  onLostPointerCapture={endDrag}
                  className={`flex max-h-[92dvh] flex-col overflow-hidden overscroll-contain rounded-t-sheet border border-line bg-shell text-ink shadow-overlay ${
                    snap === "tall" ? "sm:max-h-[min(88dvh,780px)]" : "sm:max-h-[min(88dvh,720px)]"
                  } sm:rounded-sheet`}
                >
                  {/* Drag handle. Pointer-only affordance; keyboard closes with Escape. */}
                  <div
                    aria-hidden
                    onPointerDown={beginDrag}
                    className={
                      compactHeader
                        ? "hidden"
                        : "flex min-h-11 shrink-0 touch-none cursor-grab items-center justify-center active:cursor-grabbing sm:hidden"
                    }
                  >
                    <span className="h-1 w-10 rounded-full bg-line-strong" />
                  </div>

                  <div className="relative flex min-h-0 flex-1 flex-col">
                    <div
                      ref={attachScroller}
                      onScroll={(event) => {
                        const el = event.currentTarget;
                        lastScroll.current = el.scrollTop;
                        const next = readScrollEdges(el);
                        setScrollEdges((previous) =>
                          previous.top === next.top && previous.bottom === next.bottom
                            ? previous
                            : next,
                        );
                      }}
                      className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-8"
                      data-sheet-scroll=""
                    >
                      <div
                        data-material="surface"
                        onPointerDown={(event) => {
                          if (window.matchMedia("(max-width: 639.98px)").matches) {
                            beginDrag(event);
                          }
                        }}
                        className={`sticky top-0 z-10 max-sm:touch-none -mx-5 flex items-center gap-3 bg-shell/95 px-5 ${compactHeader ? "pt-4 pb-3 sm:pt-3 sm:pb-3" : "py-3.5"} backdrop-blur-sm sm:-mx-6 sm:px-6 ${
                          hideHeaderTitle
                            ? "justify-end"
                            : compactHeader
                              ? "grid grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] border-b border-line/50"
                              : "justify-between border-b border-line/70"
                        }`}
                      >
                        {compactHeader && snap !== "full" && (
                          <span
                            aria-hidden
                            className="absolute left-1/2 top-2 h-1 w-9 -translate-x-1/2 rounded-full bg-line-strong/45 sm:hidden"
                          />
                        )}
                        {compactHeader && !hideHeaderTitle && (
                          <Dialog.Close asChild>
                            <motion.button
                              type="button"
                              aria-label="Close"
                              title="Close"
                              whileTap={press}
                              transition={spring.snappy}
                              className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-inset text-ink transition-colors duration-short ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-line/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                            >
                              <X aria-hidden className="size-4.5" />
                            </motion.button>
                          </Dialog.Close>
                        )}
                        <Dialog.Title
                          className={
                            hideHeaderTitle
                              ? "sr-only"
                              : compactHeader
                                ? "truncate text-center text-callout font-semibold text-ink"
                                : "text-title-3 font-semibold text-ink"
                          }
                        >
                          {title}
                        </Dialog.Title>
                        {compactHeader && !hideHeaderTitle ? (
                          <span aria-hidden className="size-11 shrink-0" />
                        ) : (
                          <Dialog.Close asChild>
                            <motion.button
                              type="button"
                              aria-label="Close"
                              title="Close"
                              whileTap={press}
                              transition={spring.snappy}
                              className="-mr-1 inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-inset text-ink transition-colors duration-short ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-line/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                            >
                              <X aria-hidden className="size-4.5" />
                            </motion.button>
                          </Dialog.Close>
                        )}
                      </div>
                      <div className={hideHeaderTitle ? "pt-2" : compactHeader ? "pt-5" : "pt-5"}>
                        {children}
                      </div>
                    </div>
                    <div
                      aria-hidden
                      data-scroll-fade=""
                      className={`pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-shell to-transparent transition-opacity duration-short ease-ui ${
                        scrollEdges.bottom ? "opacity-0" : "opacity-100"
                      }`}
                    />
                  </div>
                  {footer && (
                    <div
                      className={`shrink-0 border-t border-line/60 bg-shell px-5 pb-[max(0.875rem,env(safe-area-inset-bottom))] pt-3.5 sm:px-6 ${compactHeader ? "relative shadow-[0_-8px_24px_rgb(0_0_0/0.03)]" : ""}`}
                    >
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
