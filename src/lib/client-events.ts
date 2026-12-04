"use client";

import type { AppEvent } from "@/lib/events";

function eventId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `evt-${Math.random().toString(16).slice(2)}`;
}

/** Sends one signal without blocking the interaction that produced it. */
export function track(event: Omit<AppEvent, "id" | "at"> & { id?: string }): void {
  const body = JSON.stringify({ ...event, id: event.id ?? eventId(), at: Date.now() });
  void fetch("/api/events", {
    method: "POST",
    body,
    keepalive: true,
    headers: { "content-type": "application/json" },
  }).catch(() => {
    // Signals are best effort: a failed write must never block a quote.
  });
}
