"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";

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
