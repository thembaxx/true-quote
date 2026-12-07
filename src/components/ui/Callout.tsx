import type { ReactNode } from "react";
import { Info, SealCheck } from "@phosphor-icons/react";
import { keepMoneyTogether } from "@/lib/keep-money";

export type CalloutTone = "catch" | "verified" | "info";

const TONE: Record<CalloutTone, { surface: string; text: string; icon?: ReactNode; label: string }> = {
  catch: {
    surface: "border-l-2 border-warn bg-warn-soft/45 py-1 pl-4 pr-1",
    text: "text-ink",
    label: "The catch",
  },
  verified: {
    surface: "border border-verify/30 bg-verify-soft/60 rounded-input",
    text: "text-ink",
    icon: <SealCheck weight="fill" aria-hidden className="size-4 shrink-0 text-verify" />,
    label: "Checked",
  },
  info: {
    surface: "border border-line bg-canvas-deep/50 rounded-input",
    text: "text-ink",
    icon: <Info aria-hidden className="size-4 shrink-0 text-accent" />,
    label: "Note",
  },
};

/**
 * A fine-print block. The catch tone is the default for `finePrintCatch`:
 * it is the product, so its text renders at 15px in full ink, never muted,
 * never collapsed, and always carries its label.
 */
export function Callout({
  tone = "catch",
  label,
  children,
  className = "",
  textClassName = "",
}: {
  tone?: CalloutTone;
  /** Overrides the tone's default label. */
  label?: string;
  children: ReactNode;
  className?: string;
  /** Extra classes on the body, such as a line clamp for a card summary. */
  textClassName?: string;
}) {
  const style = TONE[tone];
  const labelTone =
    tone === "catch" ? "text-warn" : tone === "verified" ? "text-verify" : "text-accent";

  return (
    <div
      role="note"
      className={`flex flex-col gap-1.5 ${style.surface} ${className}`}
    >
      <span
        className={`flex items-center gap-1.5 text-[0.6875rem] font-semibold uppercase leading-none tracking-[0.08em] ${labelTone}`}
      >
        {style.icon}
        {label ?? style.label}
      </span>
      <p className={`text-callout leading-[1.5] text-pretty ${style.text} ${textClassName}`}>
        {keepMoneyTogether(children as string)}
      </p>
    </div>
  );
}
