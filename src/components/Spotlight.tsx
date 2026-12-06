"use client";

import { useEffect } from "react";

/**
 * The reference cards carry a soft accent glow that follows the pointer. One
 * delegated listener writes the pointer position into any `[data-spotlight]`
 * surface; the drawing itself is a CSS pseudo-element, so it costs no render.
 * Touch and reduced-motion readers never see it move.
 */
export function Spotlight() {
  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

    let frame = 0;
    let last: PointerEvent | null = null;

    const paint = () => {
      frame = 0;
      if (!last) return;
      const surface = (last.target as Element | null)?.closest?.("[data-spotlight]");
      if (!(surface instanceof HTMLElement)) return;
      const box = surface.getBoundingClientRect();
      surface.style.setProperty("--mx", `${last.clientX - box.left}px`);
      surface.style.setProperty("--my", `${last.clientY - box.top}px`);
    };

    const onMove = (event: PointerEvent) => {
      last = event;
      if (!frame) frame = requestAnimationFrame(paint);
    };

    document.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      document.removeEventListener("pointermove", onMove);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return null;
}
