"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * Device-wide view preferences: how prices are shown (monthly or annual) and
 * whether comparison tables lead with differences only. These are pure chrome
 * — no figure, profile detail or consent choice ever lives here — so they are
 * safe to keep in localStorage across sessions.
 *
 * The shape follows theme.ts: an external store over localStorage with
 * validation reads, a null server snapshot (defaults apply on first paint),
 * and cross-tab sync through the `storage` event.
 */

export type CadencePreference = "monthly" | "annual";

export const CADENCE_STORAGE_KEY = "truequote.cadence";
export const DIFFERENCES_ONLY_STORAGE_KEY = "truequote.differencesOnly";

export interface PreferenceStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function parseCadencePreference(value: unknown): CadencePreference | null {
  return value === "monthly" || value === "annual" ? value : null;
}

export function parseDifferencesOnlyPreference(value: unknown): boolean | null {
  if (value === "true") return true;
  if (value === "false") return false;
  return null;
}

export function readCadencePreference(storage: PreferenceStorage): CadencePreference | null {
  try {
    return parseCadencePreference(storage.getItem(CADENCE_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function readDifferencesOnlyPreference(storage: PreferenceStorage): boolean | null {
  try {
    return parseDifferencesOnlyPreference(storage.getItem(DIFFERENCES_ONLY_STORAGE_KEY));
  } catch {
    return null;
  }
}

type Listener = () => void;

const listeners = new Set<Listener>();

function notify(): void {
  for (const listener of listeners) listener();
}

/**
 * In-memory mirrors of the last written values. Where localStorage refuses writes, the
 * write below could only notify — and the re-read snapshot would fall back to the default,
 * snapping the toggle back. The mirror serves this page view; a storage event (another
 * tab's write) clears it so cross-tab sync still reads through.
 */
let cadenceCache: CadencePreference | null = null;
let differencesOnlyCache: boolean | null = null;

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  const onStorage = () => {
    cadenceCache = null;
    differencesOnlyCache = null;
    notify();
  };
  try {
    window.addEventListener("storage", onStorage);
  } catch {
    // No window (tests, prerender): the in-page setters still notify.
  }
  return () => {
    listeners.delete(listener);
    try {
      window.removeEventListener("storage", onStorage);
    } catch {
      // Nothing to remove.
    }
  };
}

function getCadenceSnapshot(): CadencePreference | null {
  if (cadenceCache !== null) return cadenceCache;
  try {
    cadenceCache = readCadencePreference(window.localStorage);
    return cadenceCache;
  } catch {
    return null;
  }
}

function getDifferencesOnlySnapshot(): boolean | null {
  if (differencesOnlyCache !== null) return differencesOnlyCache;
  try {
    differencesOnlyCache = readDifferencesOnlyPreference(window.localStorage);
    return differencesOnlyCache;
  } catch {
    return null;
  }
}

function getServerSnapshot(): null {
  return null;
}

export function writeCadencePreference(next: CadencePreference): void {
  cadenceCache = next;
  try {
    window.localStorage.setItem(CADENCE_STORAGE_KEY, next);
  } catch {
    // A refused store still gets the preference for this page view (via the mirror above).
  }
  notify();
}

export function writeDifferencesOnlyPreference(next: boolean): void {
  differencesOnlyCache = next;
  try {
    window.localStorage.setItem(DIFFERENCES_ONLY_STORAGE_KEY, next ? "true" : "false");
  } catch {
    // A refused store still gets the preference for this page view (via the mirror above).
  }
  notify();
}

/** The price cadence every deck and inline answer shows, remembered on this device. */
export function useCadencePreference(): [CadencePreference, (next: CadencePreference) => void] {
  const stored = useSyncExternalStore(subscribe, getCadenceSnapshot, getServerSnapshot);
  const setCadence = useCallback((next: CadencePreference) => writeCadencePreference(next), []);
  return [stored ?? "monthly", setCadence];
}

/**
 * Whether comparison surfaces hide rows that are identical across offers.
 * `fallback` is the surface's own default until the reader chooses once.
 */
export function useDifferencesOnlyPreference(fallback = false): [boolean, (next: boolean) => void] {
  const stored = useSyncExternalStore(subscribe, getDifferencesOnlySnapshot, getServerSnapshot);
  const setDifferencesOnly = useCallback(
    (next: boolean) => writeDifferencesOnlyPreference(next),
    [],
  );
  return [stored ?? fallback, setDifferencesOnly];
}
