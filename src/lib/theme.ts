"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Appearance preference. `auto` follows the operating system; the resolved
 * value is applied as `data-theme` on <html> by the inline script in
 * layout.tsx before first paint, and kept in step here afterwards.
 */
export type ThemeMode = "auto" | "light" | "dark";

export const THEME_STORAGE_KEY = "truequote.theme";

function readStoredMode(): ThemeMode {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === "light" || stored === "dark" || stored === "auto") return stored;
  } catch {
    // Private mode can refuse storage; auto still works.
  }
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
  try {
    document.documentElement.dataset.theme = resolve(mode);
  } catch {
    // Nothing to apply into.
  }
}

/** Reads and sets the appearance preference, keeping <html data-theme> in step. */
export function useTheme(): {
  mode: ThemeMode;
  resolved: "light" | "dark";
  setMode: (mode: ThemeMode) => void;
} {
  const [mode, setModeState] = useState<ThemeMode>("auto");
  const [resolved, setResolved] = useState<"light" | "dark">("light");

  // The inline script already applied the stored mode; read it once on mount.
  useEffect(() => {
    const stored = readStoredMode();
    setModeState(stored);
    setResolved(resolve(stored));
  }, []);

  // While following the system, keep up with live changes.
  useEffect(() => {
    if (mode !== "auto") return;
    try {
      const query = window.matchMedia("(prefers-color-scheme: dark)");
      const onChange = () => {
        apply("auto");
        setResolved(resolve("auto"));
      };
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    } catch {
      return;
    }
  }, [mode]);

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // A refused store still gets the theme for this page view.
    }
    apply(next);
    setResolved(resolve(next));
  }, []);

  return { mode, resolved, setMode };
}