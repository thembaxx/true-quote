import type { ReactNode } from "react";

export type PillTone = "accent" | "neutral" | "catch" | "verify";

const TONE: Record<PillTone, string> = {
  accent: "border-transparent bg-accent-fill text-on-accent",
  neutral: "border-transparent bg-ink text-canvas",
  catch: "border-transparent bg-warn text-on-warn",
  verify: "border-transparent bg-verify text-on-verify",
};

/** A small solid labelled badge: rank, status, category. Text, never colour alone. */
export function Pill({
  tone = "neutral",
  dot = false,
  children,
  className = "",
}: {
  tone?: PillTone;
  /** Leading status dot, aria-hidden. */
  dot?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex min-w-0 max-w-full truncate items-center gap-1.5 rounded-full border px-2.5 py-1 text-caption font-semibold leading-none ${TONE[tone]} ${className}`}
    >
      {dot && <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-current" />}
      {children}
    </span>
  );
}
