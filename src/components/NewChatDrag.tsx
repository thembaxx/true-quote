"use client";

import { useCallback, useRef, useState } from "react";
import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { spring } from "@/lib/motion";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { Pencil } from "@phosphor-icons/react";
import { Icon } from "@/components/ui/Icon";

/* ------------------------------------------------------------------ *
 * NewChatDrag
 *
 * An original take on the ChatGPT "new chat" drag-up gesture
 * (open-ui guides/shots/2200: "ChatGPT New Chat Drag Up Gesture
 * Animation") for the bottom of the conversation area.
 *
 * Rest
 *   A neutral outlined ring on a 44 px touch target (the minimum the
 *   desk guarantees for every pressable surface).
 * Drag up
 *   The ring follows the finger and a clockwise arc draws along it,
 *   proportional to the drag distance.
 * Threshold
 *   Releasing at or past the threshold snaps the ring into a solid blue
 *   circular button with a pencil icon (punchy spring scale) and starts a
 *   new chat. Releasing short of the threshold, dragging back down, or a
 *   pointer cancel springs back to rest without acting (cancellation).
 * Keyboard
 *   The ring is a real button, so Enter / Space start a new chat — the
 *   keyboard alternative required by AI.md.
 * Reduced motion
 *   Drag travel and the press spring collapse to instant state changes,
 *   but the gesture still commits on threshold and the keyboard
 *   alternative always works.
 *
 * Layout rule: only transform / opacity are animated, so nothing shifts
 * surrounding content and the single visual anchor keeps its identity
 * across the ring → button morph.
 * ------------------------------------------------------------------ */

const RING_R = 15;            // progress-ring radius
const STROKE = 3;
const CIRCUMFERENCE = 2 * Math.PI * RING_R;
const THRESHOLD_PX = 100;     // drag distance that commits
const TAP_PX = 6;             // under this, a release is a tap, not a drag

interface NewChatDragProps {
  onNewChat: () => void;
}

export function NewChatDrag({ onNewChat }: NewChatDragProps) {
  const reduce = useAppReducedMotion();
  const targetRef = useRef<HTMLButtonElement>(null);
  const [committed, setCommitted] = useState(false);
  const [dragPercent, setDragPercent] = useState(0);
  const dragY = useMotionValue(0);
  const dragScale = useMotionValue(1);
  const progress = useMotionValue(0);
  const dashOffset = useTransform(progress, (p) => CIRCUMFERENCE * (1 - p));
  const start = useRef({ y: 0 });
  const peak = useRef(0);
  const dragging = useRef(false);
  const committedRef = useRef(false);

  const moveRef = useRef<EventListener | null>(null);
  const upRef = useRef<EventListener | null>(null);
  const cancelRef = useRef<EventListener | null>(null);

  const stopListening = useCallback(() => {
    const move = moveRef.current;
    const up = upRef.current;
    const cancel = cancelRef.current;
    if (move) window.removeEventListener("pointermove", move);
    if (up) window.removeEventListener("pointerup", up);
    if (cancel) window.removeEventListener("pointercancel", cancel);
    moveRef.current = null;
    upRef.current = null;
    cancelRef.current = null;
    dragging.current = false;
  }, []);

  const goHome = useCallback(() => {
    stopListening();
    if (reduce) {
      dragY.set(0);
      dragScale.set(1);
      progress.set(0);
      setDragPercent(0);
    } else {
      animate(dragY, 0, { ...spring.gentle });
      animate(dragScale, 1, { ...spring.gentle });
      animate(progress, 0, { ...spring.gentle });
      setDragPercent(0);
    }
  }, [reduce, stopListening, dragY, dragScale, progress]);

  const performCommit = useCallback(() => {
    committedRef.current = true;
    setCommitted(true);
    if (reduce) {
      dragScale.set(1);
    } else {
      animate(dragScale, 0.86, {
        ...spring.snappy,
        onComplete: () => animate(dragScale, 1, { ...spring.gentle }),
      });
    }
    onNewChat();
  }, [reduce, dragScale, onNewChat]);

  const onPointerDown = useCallback(
    (event: React.PointerEvent<HTMLButtonElement>) => {
      if (committedRef.current) return;
      const el = targetRef.current;
      if (!el) return;
      try {
        el.setPointerCapture(event.pointerId);
      } catch {
        // Capture not supported; fall back to bubble-phase listeners.
      }
      dragging.current = true;
      peak.current = 0;
      start.current = { y: event.clientY };
      dragY.set(0);
      progress.set(0);
      setDragPercent(0);

      const onMove: EventListener = (event) => {
        const ev = event as PointerEvent;
        if (!dragging.current || committedRef.current) return;
        const dy = Math.max(0, start.current.y - ev.clientY); // up is positive
        peak.current = Math.max(peak.current, dy);
        const clamped = Math.min(dy, THRESHOLD_PX);
        if (!reduce) {
          dragY.set(-clamped);
          progress.set(clamped / THRESHOLD_PX);
        }
        setDragPercent(Math.round((clamped / THRESHOLD_PX) * 100));
      };

      const onUp: EventListener = (event) => {
        const ev = event as PointerEvent;
        dragging.current = false;
        try {
          targetRef.current?.releasePointerCapture(ev.pointerId);
        } catch {
          // Already released.
        }
        stopListening();
        if (committedRef.current) return;
        const dy = Math.max(0, start.current.y - ev.clientY);
        // Only a near-stationary release counts as a tap; anything the finger
        // actually traveled is a drag gesture that commits or cancels, so
        // dragging back down to the origin cancels instead of firing.
        if (peak.current <= TAP_PX) {
          onNewChat();
          return;
        }
        if (dy >= THRESHOLD_PX) {
          performCommit();
        } else {
          goHome();
        }
      };

      const onCancel: EventListener = () => {
        dragging.current = false;
        stopListening();
        if (committedRef.current) return;
        goHome();
      };

      moveRef.current = onMove;
      upRef.current = onUp;
      cancelRef.current = onCancel;
      window.addEventListener("pointermove", onMove, { passive: false });
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onCancel);
      window.addEventListener("pointercancel", onCancel);
    },
    [reduce, stopListening, goHome, performCommit, onNewChat, dragY, progress],
  );

  const onKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLButtonElement>) => {
      if (event.key === "Enter" || event.key === " ") {
        if (event.key === " ") event.preventDefault();
        onNewChat();
      }
    },
    [onNewChat],
  );

  return (
    <motion.button
      ref={targetRef}
      type="button"
      aria-label="Start a new chat"
      aria-valuenow={dragPercent}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-pressed={committed ? true : undefined}
      data-new-chat-drag=""
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      style={{
        touchAction: "none",
        y: dragY,
        scale: dragScale,
      }}
      className={`
        size-11 rounded-full flex items-center justify-center
        ${committed
          ? "bg-accent border-none shadow-lift"
          : "bg-surface border border-line/70"}
        [@media(hover:hover)_and_(pointer:fine)]:enabled:hover:bg-inset
        focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent
      `}
    >
      {!committed && (
        <svg viewBox="0 0 44 44" className="size-full" aria-hidden>
          <circle
            cx="22"
            cy="22"
            r={RING_R}
            stroke="var(--color-line)"
            strokeWidth={STROKE}
            fill="none"
            className="transition-colors duration-short ease-ui"
          />
          <motion.circle
            cx="22"
            cy="22"
            r={RING_R}
            stroke="var(--color-accent)"
            strokeWidth={STROKE}
            fill="none"
            strokeLinecap="round"
            transform="rotate(-90 22 22)"
            strokeDasharray={CIRCUMFERENCE}
            style={{ strokeDashoffset: dashOffset }}
          />
        </svg>
      )}
      {committed && (
        <span className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <Icon icon={Pencil} weight="fill" size="sm" className="text-on-accent" />
        </span>
      )}
    </motion.button>
  );
}
