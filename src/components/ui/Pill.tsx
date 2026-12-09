import type { ReactNode } from "react";

export type PillTone = "accent" | "neutral" | "catch" | "verify";

const TONE: Record<PillTone, string> = {
  accent: "border-accent/30 bg-accent-soft text-accent",
  neutral: "border-line bg-muted text-ink-muted",
  catch: "border-warn/35 bg-warn-soft text-warn",
  verify: "border-verify/35 bg-verify-soft text-verify",
};

/** A small labelled chip: rank badge, status, category. Text, never colour alone. */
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
      className={`inline-flex min-w-0 max-w-full truncate items-center gap-1.5 rounded-full border px-2 py-1 text-caption font-medium leading-none ${TONE[tone]} ${className}`}
    >
      {dot && <span aria-hidden className="size-1 rounded-full bg-current" />}
      {children}
    </span>
  );
}
