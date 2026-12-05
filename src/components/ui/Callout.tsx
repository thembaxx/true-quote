import type { ReactNode } from "react";
import { Info, SealCheck, Warning } from "@phosphor-icons/react";
import { keepMoneyTogether } from "@/lib/keep-money";

export type CalloutTone = "catch" | "verified" | "info";

const TONE: Record<CalloutTone, { surface: string; text: string; icon: ReactNode; label: string }> = {
  catch: {
    surface: "border-warn/25 bg-warn-soft/70",
    text: "text-ink",
    icon: <Warning weight="fill" aria-hidden className="size-4 shrink-0 text-warn" />,
    label: "The catch",
  },
  verified: {
    surface: "border-verify/30 bg-verify-soft/60",
    text: "text-ink",
    icon: <SealCheck weight="fill" aria-hidden className="size-4 shrink-0 text-verify" />,
    label: "Checked",
  },
  info: {
    surface: "border-line bg-canvas-deep/50",
    text: "text-ink",
    icon: <Info aria-hidden className="size-4 shrink-0 text-accent" />,
    label: "Note",
  },
};

/**
 * A fine-print block. The catch tone is the default for `finePrintCatch`:
 * it is the product, so its text renders at 15px in full ink, never muted,
 * never collapsed, never colour alone (icon plus label).
 */
export function Callout({
  tone = "catch",
  label,
  children,
  className = "",
}: {
  tone?: CalloutTone;
  /** Overrides the tone's default label. */
  label?: string;
  children: ReactNode;
  className?: string;
}) {
  const style = TONE[tone];
  return (
    <div role="note" className={`flex flex-col gap-1 rounded-input border px-3 py-2.5 ${style.surface} ${className}`}>
      <div className="flex items-baseline justify-between gap-2">
        <span
          className={`flex items-center gap-1.5 font-mono text-micro uppercase font-medium ${tone === "catch" ? "text-warn" : tone === "verified" ? "text-verify" : "text-accent"}`}
        >
          {style.icon}
          {label ?? style.label}
        </span>
      </div>
      <p className={`text-footnote text-pretty ${style.text}`}>{keepMoneyTogether(children as string)}</p>
    </div>
  );
}