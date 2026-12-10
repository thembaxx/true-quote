"use client";

import { useEffect } from "react";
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

/** Mirrors the panel's current values into its session draft whenever they move. */
export function usePersistLiveDraft(key: string | null, values: Record<string, unknown>): void {
  const serialized = JSON.stringify(values);
  useEffect(() => {
    if (!key) return;
    try {
      window.sessionStorage.setItem(key, serialized);
    } catch {
      // A full or refused store only costs the resume, not this view.
    }
  }, [key, serialized]);
}
