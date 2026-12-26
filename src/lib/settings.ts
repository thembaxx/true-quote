"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";

export type SettingsPrefs = {
  reducedMotion: boolean;
  largeText: boolean;
  highContrast: boolean;
  contactConsentDefault: boolean;
  quoteReminders: boolean;
  offerUpdates: boolean;
  haptics: boolean;
  sounds: boolean;
};

export const SETTINGS_STORAGE_KEY = "truequote.settings";

const DEFAULT_PREFS: SettingsPrefs = {
  reducedMotion: false,
  largeText: false,
  highContrast: false,
  contactConsentDefault: false,
  quoteReminders: false,
  offerUpdates: false,
  haptics: false,
  sounds: false,
};

type Listener = () => void;
const listeners = new Set<Listener>();

function notify(): void {
  for (const listener of listeners) listener();
}

let prefsCache: SettingsPrefs | null = null;

/** Stable default snapshot, returned — not rebuilt — when nothing is stored. */
const DEFAULT_SNAPSHOT: SettingsPrefs = { ...DEFAULT_PREFS };

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  const onStorage = () => {
    prefsCache = null;
    listener();
  };
  try {
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("storage", onStorage);
      listeners.delete(listener);
    };
  } catch {
    listeners.delete(listener);
    return () => {};
  }
}

export function getPrefsSnapshot(): SettingsPrefs {
  if (prefsCache !== null) return prefsCache;
  try {
    const stored = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (stored) {
      const parsed: unknown = JSON.parse(stored);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        const record = parsed as Record<string, unknown>;
        const next: SettingsPrefs = { ...DEFAULT_PREFS };
        for (const key of Object.keys(DEFAULT_PREFS) as (keyof SettingsPrefs)[]) {
          if (typeof record[key] === "boolean") next[key] = record[key];
        }
        prefsCache = next;
        return prefsCache;
      }
    }
  } catch {
    // Private mode can refuse storage; defaults still work.
  }
  // Return one stable object, not a fresh literal each call: useSyncExternalStore
  // compares snapshots with Object.is, so a new object every call re-renders forever.
  prefsCache = DEFAULT_SNAPSHOT;
  return prefsCache;
}

function getServerSnapshot(): SettingsPrefs {
  return DEFAULT_SNAPSHOT;
}

function setPrefs(next: Partial<SettingsPrefs>): void {
  const merged = { ...getPrefsSnapshot(), ...next };
  prefsCache = merged;
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(merged));
  } catch {
    // Refused store still gets the prefs for this page view (via mirror above).
  }
  notify();
}

export function useSettings(): {
  prefs: SettingsPrefs;
  setPref: (key: keyof SettingsPrefs, value: boolean) => void;
  resetPref: (key: keyof SettingsPrefs) => void;
} {
  const prefs = useSyncExternalStore(subscribe, getPrefsSnapshot, getServerSnapshot);

  const setPref = useCallback((key: keyof SettingsPrefs, value: boolean) => {
    setPrefs({ [key]: value });
  }, []);

  const resetPref = useCallback((key: keyof SettingsPrefs) => {
    setPrefs({ [key]: DEFAULT_PREFS[key] });
  }, []);

  return { prefs, setPref, resetPref };
}

export function useReducedMotionFromSettings(): boolean {
  return useSettings().prefs.reducedMotion;
}

/**
 * Applies `data-large-text` and `data-high-contrast` on <html> so every
 * component can scale type and contrast through CSS alone. Mirrors
 * `useTheme` in theme.ts: reads before first paint via the inline script
 * in layout.tsx, then stays in step after hydration.
 */
export function useDisplaySettings(): {
  largeText: boolean;
  highContrast: boolean;
  setLargeText: (value: boolean) => void;
  setHighContrast: (value: boolean) => void;
} {
  const { prefs, setPref } = useSettings();

  useEffect(() => {
    try {
      document.documentElement.dataset.largeText = String(prefs.largeText);
      document.documentElement.dataset.highContrast = String(prefs.highContrast);
    } catch {
      // Nothing to apply into.
    }
  }, [prefs.largeText, prefs.highContrast]);

  const setLargeText = useCallback((value: boolean) => setPref("largeText", value), [setPref]);
  const setHighContrast = useCallback(
    (value: boolean) => setPref("highContrast", value),
    [setPref],
  );

  return {
    largeText: prefs.largeText,
    highContrast: prefs.highContrast,
    setLargeText,
    setHighContrast,
  };
}
