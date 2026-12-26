export type FigureSize = "hero" | "figure" | "row" | "control" | "caption";
export type FigureTone = "ink" | "accent" | "warn" | "catch" | "verify";

const SIZE: Record<FigureSize, string> = {
  hero: "text-figure-hero",
  figure: "text-figure",
  row: "text-figure-row",
  control: "text-footnote",
  caption: "text-caption",
};

const TONE_CLASS: Record<FigureTone, string> = {
  ink: "text-ink",
  accent: "text-accent",
  warn: "text-warn",
  catch: "text-catch",
  verify: "text-verify",
};

export function Figure({
  value,
  size = "figure",
  tone = "ink",
  post,
  className = "",
  announce = true,
}: {
  value: string;
  size?: FigureSize;
  tone?: FigureTone;
  /** Unit text set on the same baseline, e.g. "/ month". */
  post?: string;
  className?: string;
  /** Skip the extra live region when a surrounding result region already announces. */
  announce?: boolean;
}) {
  return (
    <span
      className={`figure tabular-nums ${SIZE[size]} ${TONE_CLASS[tone]} ${className}`}
      aria-live={announce ? "polite" : undefined}
      aria-atomic={announce || undefined}
    >
      {value}
      {post && <span className="ml-1 text-body font-normal">{post}</span>}
    </span>
  );
}
