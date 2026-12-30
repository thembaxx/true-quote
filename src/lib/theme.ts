"use client";

import { useCallback, useSyncExternalStore } from "react";
import { BRAND_COLORS } from "@/lib/brand-mark";

/**
 * Appearance preference. `auto` follows the operating system; the resolved
 * value is applied as `data-theme` on <html> by the inline script in
 * layout.tsx before first paint, and kept in step here afterwards.
 */
export type ThemeMode = "auto" | "light" | "dark";

export const THEME_STORAGE_KEY = "truequote.theme";

type Listener = () => void;

const listeners = new Set<Listener>();

function notify(): void {
  for (const listener of listeners) listener();
}

/**
 * The last written mode, mirrored in memory: where storage refuses the write, a re-read
 * snapshot would fall back to "auto" and the segmented control (and next system change)
 * would undo the choice the person just made. A storage event (another tab's write) is
 * the only thing that clears the mirror; an OS colour-scheme flip must not.
 */
let modeCache: ThemeMode | null = null;

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  const onMediaChange = () => {
    // While following the system, keep <html data-theme> in step live.
    apply(getModeSnapshot());
    listener();
  };
  const onStorage = () => {
    modeCache = null;
    onMediaChange();
  };
  try {
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    query.addEventListener("change", onMediaChange);
    window.addEventListener("storage", onStorage);
    return () => {
      query.removeEventListener("change", onMediaChange);
      window.removeEventListener("storage", onStorage);
      listeners.delete(listener);
    };
  } catch {
    listeners.delete(listener);
    return () => {};
  }
}

function getModeSnapshot(): ThemeMode {
  if (modeCache !== null) return modeCache;
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === "light" || stored === "dark" || stored === "auto") {
      modeCache = stored;
      return stored;
    }
  } catch {
    // Private mode can refuse storage; auto still works.
  }
  return "auto";
}

function getServerSnapshot(): ThemeMode {
  return "auto";
}

function resolve(mode: ThemeMode): "light" | "dark" {
  if (mode !== "auto") return mode;
  try {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  } catch {
    return "light";
  }
}

function apply(mode: ThemeMode): void {
  const resolved = resolve(mode);
  try {
    document.documentElement.dataset.theme = resolved;
    // Keep browser chrome (and iOS standalone status bar) on the app's ground,
    // even when the chosen theme differs from the operating system scheme.
    const ground = resolved === "dark" ? BRAND_COLORS.darkGround : BRAND_COLORS.lightGround;
    document
      .querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
      .forEach((meta) => meta.setAttribute("content", ground));
  } catch {
    // Nothing to apply into.
  }
}

function getResolvedSnapshot(): "light" | "dark" {
  return resolve(getModeSnapshot());
}

function getResolvedServerSnapshot(): "light" | "dark" {
  return "light";
}

/** Reads and sets the appearance preference, keeping <html data-theme> in step. */
export function useTheme(): {
  mode: ThemeMode;
  resolved: "light" | "dark";
  setMode: (mode: ThemeMode) => void;
} {
  const mode = useSyncExternalStore(subscribe, getModeSnapshot, getServerSnapshot);
  const resolved = useSyncExternalStore(subscribe, getResolvedSnapshot, getResolvedServerSnapshot);

  const setMode = useCallback((next: ThemeMode) => {
    modeCache = next;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // A refused store still gets the theme for this page view (via the mirror above).
    }
    apply(next);
    notify();
  }, []);

  return { mode, resolved, setMode };
}
