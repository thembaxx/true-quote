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
      const header = document.querySelector(".desk-stage header");
      const occupied = next + (header?.getBoundingClientRect().height ?? 0);
      const inFlow = occupied > (window.visualViewport?.height ?? window.innerHeight) / 2;
      dock.toggleAttribute("data-in-flow", inFlow);
      const clearance = inFlow ? 0 : next;
      setDockHeight((prev) => (Math.abs(prev - clearance) > 1 ? clearance : prev));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(dock);
    window.visualViewport?.addEventListener("resize", measure);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.visualViewport?.removeEventListener("resize", measure);
      window.removeEventListener("resize", measure);
    };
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
