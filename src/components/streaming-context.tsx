"use client";

import { createContext, useContext, type ReactNode } from "react";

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
