"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { deriveWidgetStage, barsSettled, type WidgetStage } from "@/lib/widget-envelope";

// ── Per-turn streaming flag ───────────────────────────────────────────────────

const StreamingContext = createContext(false);

/** Lets rendered cards tell "still arriving" apart from "genuinely empty". */
export function StreamingScope({
  streaming,
  children,
}: {
  streaming: boolean;
  children: ReactNode;
}) {
  return <StreamingContext.Provider value={streaming}>{children}</StreamingContext.Provider>;
}

export function useStreaming() {
  return useContext(StreamingContext);
}

// ── Widget stage context (Pi Roam "diffed live widgets") ─────────────────────

/**
 * Carries the widget stage for the current turn so bar widgets (CoverBars,
 * LimitRangeBar, InstalmentBreakdown) can decide whether to animate to their
 * target widths or stay at zero.
 *
 * Derived from `streaming` and `hasToolResults` by `deriveWidgetStage()`.
 * Cards read it via `useWidgetStage()` without any additional prop-drilling.
 */
const WidgetStageContext = createContext<WidgetStage>("final");

export function WidgetStageScope({
  streaming,
  hasToolResults,
  children,
}: {
  streaming: boolean;
  hasToolResults: boolean;
  children: ReactNode;
}) {
  const stage = useMemo(
    () => deriveWidgetStage(streaming, hasToolResults),
    [streaming, hasToolResults],
  );
  return <WidgetStageContext.Provider value={stage}>{children}</WidgetStageContext.Provider>;
}

/** Returns true when bar widgets should animate to their target widths. */
export function useBarsSettled(): boolean {
  return barsSettled(useContext(WidgetStageContext));
}

// ── Desk-wide busy flag ───────────────────────────────────────────────────────

const DeskBusyContext = createContext(false);

/**
 * Desk-wide busy: a run is in flight *anywhere*, including one started after
 * this turn rendered. Per-turn streaming scopes only know about their own
 * turn, so controls on older turns would look live while the desk refuses
 * their sends — this is the signal those controls disable on instead.
 */
export function DeskBusyScope({ busy, children }: { busy: boolean; children: ReactNode }) {
  const value = useMemo(() => busy, [busy]);
  return <DeskBusyContext.Provider value={value}>{children}</DeskBusyContext.Provider>;
}

export function useDeskBusy() {
  return useContext(DeskBusyContext);
}
