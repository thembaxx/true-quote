import { useEffect, useLayoutEffect, useRef, useState } from "react";

const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Measures the sticky conversation dock so the main column's bottom padding
 * tracks the real dock height instead of a fixed guess. Exposes a ref to
 * attach to the dock element and the measured height in px.
 */
export function useDockHeight(hasMessages: boolean): {
  dockRef: React.RefObject<HTMLDivElement | null>;
  dockHeight: number;
} {
  const dockRef = useRef<HTMLDivElement | null>(null);
  const [dockHeight, setDockHeight] = useState(0);

  useIsomorphicLayoutEffect(() => {
    const dock = dockRef.current;
    if (!hasMessages || !dock) {
      setDockHeight(0);
      return;
    }
    const measure = () => {
      const next = Math.round(dock.getBoundingClientRect().height);
      setDockHeight((prev) => (Math.abs(prev - next) > 1 ? next : prev));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(dock);
    return () => observer.disconnect();
  }, [hasMessages]);

  useEffect(() => {
    if (!hasMessages) return;
    const root = document.documentElement;
    root.style.setProperty("--dock-clearance", dockHeight + 16 + "px");
    return () => {
      root.style.removeProperty("--dock-clearance");
    };
  }, [dockHeight, hasMessages]);

  return { dockRef, dockHeight };
}
