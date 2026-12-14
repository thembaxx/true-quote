"use client";

import {
  type ReactNode,
  createContext,
  useContext,
  useState,
  useLayoutEffect,
  useCallback,
  useDeferredValue,
  useEffect,
  useRef,
} from "react";
import { clamp } from "@/lib/numbers";

/**
 * Session-scoped drafts for the what-if panels, on the useIntakeDraft pattern:
 * slider tweaks and the selected option for one turn survive closing the
 * sheet or reloading the tab, keyed by that turn's id. Deliberately
 * sessionStorage, not localStorage — these values price one turn's indicative
 * figures, and a draft from an earlier visit must never present itself as a
 * current quote. Reset in a panel rewrites the draft with the turn's own
 * values, so reset sticks across a reopen.
 */

type Draft = Record<string, unknown>;
export const ScenarioContext = createContext<{
  temporary: boolean;
  remember: (summary: ReactNode) => void;
  seed?: Draft;
  capture: (values: Draft) => void;
} | null>(null);

export function useScenarioDraft(key: string | null) {
  const branch = useContext(ScenarioContext);
  const [draft] = useState(() => branch?.seed ?? readLiveDraft(key));
  return draft;
}

export function liveDraftKey(turnId: string | null | undefined, kind: string): string | null {
  return turnId ? `truequote.whatif.${turnId}.${kind}` : null;
}

export function readLiveDraft(key: string | null): Record<string, unknown> | null {
  if (!key) return null;
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/** A stored number clamped into range, or the fallback when absent or malformed. */
export function draftNumber(
  draft: Record<string, unknown> | null,
  key: string,
  fallback: number,
  min: number,
  max: number,
): number {
  const value = draft?.[key];
  return typeof value === "number" && Number.isFinite(value) ? clamp(value, min, max) : fallback;
}

/** Like draftNumber, but a stored explicit `null` (budget off) stays off. */
export function draftNullableNumber(
  draft: Record<string, unknown> | null,
  key: string,
  fallback: number | null,
  min: number,
  max: number,
): number | null {
  if (draft && key in draft && draft[key] === null) return null;
  const value = draft?.[key];
  if (typeof value === "number" && Number.isFinite(value)) return clamp(value, min, max);
  return fallback;
}

export function draftString(
  draft: Record<string, unknown> | null,
  key: string,
  fallback: string | null,
): string | null {
  const value = draft?.[key];
  return typeof value === "string" && value ? value : fallback;
}

/**
 * Mirrors the panel's current values into its session draft whenever they move.
 * Writes are trailed by 250ms: a slider scrub fires a change per tick, and a
 * synchronous sessionStorage write (plus a JSON stringify) on every tick is
 * main-thread work competing with the thumb. The latest values flush on
 * unmount and pagehide, so closing the sheet or reloading mid-scrub still
 * keeps the last position. Returns a cancel: dropping the pending write (and
 * removing the stored key, the caller's job) so a commit — a saved form, a
 * recorded consent — cannot be resurrected by the unmount flush.
 */
export function usePersistLiveDraft(
  key: string | null,
  values: Record<string, unknown>,
): () => void {
  const branch = useContext(ScenarioContext);
  useLayoutEffect(() => {
    branch?.capture(values);
  }, [branch, values]);
  const storageKey = branch?.temporary ? null : key;
  const serialized = JSON.stringify(values);
  const pendingRef = useRef<{ key: string; serialized: string } | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flush = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const pending = pendingRef.current;
    pendingRef.current = null;
    if (!pending) return;
    try {
      window.sessionStorage.setItem(pending.key, pending.serialized);
    } catch {
      // A full or refused store only costs the resume, not this view.
    }
  }, []);

  const clear = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    pendingRef.current = null;
  }, []);

  useEffect(() => {
    if (!storageKey) return;
    pendingRef.current = { key: storageKey, serialized };
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(flush, 250);
  }, [storageKey, serialized, flush]);

  useEffect(() => {
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [flush]);

  return clear;
}

/**
 * The deferred-pricing snapshot every live panel shares: controls bind the
 * immediate object, engines and lock evidence read the deferred copy, so a
 * scrub settles in a background render and a figure on screen always
 * matches the inputs that priced it. The caller must memoise the snapshot
 * object — a fresh identity per render would read as permanently pending
 * and recompute the engine on every render.
 */
export function useDeferredSnapshot<T>(snapshot: T): { snapshot: T; pending: boolean } {
  const deferred = useDeferredValue(snapshot);
  return { snapshot: deferred, pending: deferred !== snapshot };
}
