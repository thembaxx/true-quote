"use client";

import * as React from "react";
import type { ReactNode } from "react";

/** A small named status badge: accent, neutral, catch, verify. */
export function Badge({
  tone = "neutral",
  children,
  className = "",
}: {
  tone?: "accent" | "neutral" | "catch" | "verify";
  children: ReactNode;
  className?: string;
}) {
  const TONE: Record<"accent" | "neutral" | "catch" | "verify", string> = {
    accent:
      "inline-flex rounded-full border px-2.5 py-1 text-caption font-semibold bg-accent-fill text-on-accent",
    neutral:
      "inline-flex rounded-full border px-2.5 py-1 text-caption font-semibold bg-ink text-canvas",
    catch:
      "inline-flex rounded-full border px-2.5 py-1 text-caption font-semibold bg-warn text-on-warn",
    verify:
      "inline-flex rounded-full border px-2.5 py-1 text-caption font-semibold bg-verify text-on-verify",
  };
  return <span className={TONE[tone] + " " + className}>{children}</span>;
}
