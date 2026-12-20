"use client";

import { useEffect, useState } from "react";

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
  try {
    window.localStorage.setItem(KEY, JSON.stringify(intent));
  } catch {
    // ignore quota / privacy errors
  }
}

export function useLastIntent(): LastIntent | null {
  const [value, setValue] = useState<LastIntent | null>(null);
  useEffect(() => {
    setValue(readLastIntent());
  }, []);
  return value;
}
