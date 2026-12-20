"use client";

import { useSyncExternalStore } from "react";

const KEY = "tq:last-intent";

export interface LastIntent {
  question: string;
  category: "medical" | "insurance" | "credit" | null;
  savedAt: number;
}

export function inferCategory(text: string): "medical" | "insurance" | "credit" | null {
  const t = text.toLowerCase();
  if (/medical|hospital|gp visit|scheme|plan/.test(t)) return "medical";
  if (/insurance|cover|excess|premium/.test(t)) return "insurance";
  if (/loan|credit|card|instalment|mortgage/.test(t)) return "credit";
  return null;
}

export function readLastIntent(): LastIntent | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LastIntent;
    if (!parsed || typeof parsed.question !== "string") return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeLastIntent(intent: LastIntent): void {
  if (typeof window === "undefined") return;
  const serialized = JSON.stringify(intent);
  try {
    window.localStorage.setItem(KEY, serialized);
  } catch {
    // ignore quota / privacy errors
  }
  cachedRaw = serialized;
  cachedIntent = intent;
  notify();
}

type Listener = () => void;

const listeners = new Set<Listener>();
let cachedRaw: string | null | undefined;
let cachedIntent: LastIntent | null = null;

function notify(): void {
  for (const listener of listeners) listener();
}

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== KEY) return;
    notify();
  };
  try {
    window.addEventListener("storage", onStorage);
  } catch {
    // No window (tests, prerender): in-page writes still notify.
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

function getSnapshot(): LastIntent | null {
  if (typeof window === "undefined") return null;
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
  if (raw === cachedRaw) return cachedIntent;
  cachedRaw = raw;
  cachedIntent = readLastIntent();
  return cachedIntent;
}

function getServerSnapshot(): null {
  return null;
}

export function useLastIntent(): LastIntent | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
