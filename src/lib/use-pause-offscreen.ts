"use client";

import { useEffect, useState, type RefObject } from "react";
import { useAppReducedMotion } from "@/components/motion/primitives";

/**
 * True when an element should pause non-essential animations: off-screen,
 * tab hidden, or reduced motion requested. Modeled on openblocks-ui's frame
 * visibility pausing to save battery and CPU on mobile devices.
 */
export function usePauseOffscreen(ref: RefObject<HTMLElement | null>): boolean {
  const reduce = useAppReducedMotion();
  const [inView, setInView] = useState(true);
  const [docVisible, setDocVisible] = useState(true);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const sync = () => setDocVisible(!document.hidden);
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);

  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setInView(entry.isIntersecting);
      },
      { threshold: 0.05 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref]);

  return reduce || !inView || !docVisible;
}
