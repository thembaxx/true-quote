"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import {
  barsSettled,
  deriveWidgetStage,
  widgetInteractive,
  type WidgetStage,
} from "@/lib/widget-envelope";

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

// ── Widget stage context (Pi Roam progressive live widgets) ───────────────────

/**
 * Carries the 3-stage widget lifecycle ("streaming" | "tool-ready" | "final")
 * so bar widgets (CoverBars, LimitRangeBar, InstalmentBreakdown, BudgetMarkerBar)
 * smoothly settle via compositor transforms as soon as typed tool outputs arrive,
 * without waiting for trailing prose tokens.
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

/** Returns the current widget lifecycle stage for this turn. */
export function useWidgetStage(): WidgetStage {
  return useContext(WidgetStageContext);
}

/** Returns true when verified figures are ready and bars may animate to target. */
export function useBarsSettled(): boolean {
  return barsSettled(useContext(WidgetStageContext));
}

/** Returns true when the turn has finished and full interactive polish is active. */
export function useWidgetInteractive(): boolean {
  return widgetInteractive(useContext(WidgetStageContext));
}

// ── Desk-wide busy flag ───────────────────────────────────────────────────────

const DeskBusyContext = createContext(false);

/**
 * Desk-wide busy: a run is in flight *anywhere*, including one started after
 * this turn rendered. Per-turn streaming scopes only know about their own
 * turn, so controls on older turns would look live while the desk refuses
 * their sends. This is the signal those controls disable on instead.
 */
export function DeskBusyScope({ busy, children }: { busy: boolean; children: ReactNode }) {
  const value = useMemo(() => busy, [busy]);
  return <DeskBusyContext.Provider value={value}>{children}</DeskBusyContext.Provider>;
}

export function useDeskBusy() {
  return useContext(DeskBusyContext);
}
