"use client";

import { useCallback, useSyncExternalStore } from "react";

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

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  const onChange = () => {
    // While following the system, keep <html data-theme> in step live.
    apply(getModeSnapshot());
    listener();
  };
  try {
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    query.addEventListener("change", onChange);
    window.addEventListener("storage", onChange);
    return () => {
      query.removeEventListener("change", onChange);
      window.removeEventListener("storage", onChange);
      listeners.delete(listener);
    };
  } catch {
    listeners.delete(listener);
    return () => {};
  }
}

function getModeSnapshot(): ThemeMode {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === "light" || stored === "dark" || stored === "auto") return stored;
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
  try {
    document.documentElement.dataset.theme = resolve(mode);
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
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // A refused store still gets the theme for this page view.
    }
    apply(next);
    notify();
  }, []);

  return { mode, resolved, setMode };
}
