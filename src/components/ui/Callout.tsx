import type { ReactNode } from "react";
import { Info } from "@phosphor-icons/react/dist/csr/Info";
import { SealCheck } from "@phosphor-icons/react/dist/csr/SealCheck";
import { WarningCircle } from "@phosphor-icons/react/dist/csr/WarningCircle";
import { CatchText } from "@/components/ui/CatchText";

export type CalloutTone = "catch" | "verified" | "info";

const TONE: Record<
  CalloutTone,
  { surface: string; text: string; icon?: ReactNode; label: string }
> = {
  // The catch is a neutral inset inside a paper card; the amber label and
  // icon carry the warning without tinting the whole panel.
  catch: {
    surface: "rounded-row border border-line/70 bg-inset px-3.5 py-3",
    text: "text-ink",
    icon: <WarningCircle weight="fill" aria-hidden className="size-3.5 shrink-0 text-catch" />,
    label: "The catch",
  },
  verified: {
    surface: "rounded-row border border-verify/25 bg-verify-soft/60 px-3.5 py-3",
    text: "text-ink",
    icon: <SealCheck weight="fill" aria-hidden className="size-3.5 shrink-0 text-verify" />,
    label: "Matched",
  },
  info: {
    surface: "rounded-row border border-line bg-inset/80 px-3.5 py-3",
    text: "text-ink",
    icon: <Info aria-hidden className="size-3.5 shrink-0 text-ink-muted" />,
    label: "Note",
  },
};

/**
 * A fine-print block. The catch tone is the default for `finePrintCatch`:
 * it is the product, so its text renders in full ink, never muted,
 * never collapsed, and always pairs its semantic colour with an icon and label.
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
    tone === "catch" ? "text-catch" : tone === "verified" ? "text-verify" : "text-ink";

  return (
    <div role="note" className={`flex flex-col gap-1 ${style.surface} ${className}`}>
      <span
        className={`flex items-center gap-1.5 text-footnote font-semibold leading-snug ${labelTone}`}
      >
        {style.icon}
        {label ?? style.label}
      </span>
      <p className={`text-callout text-pretty ${style.text} ${textClassName}`}>
        {typeof children === "string" ? <CatchText text={children} /> : children}
      </p>
    </div>
  );
}
