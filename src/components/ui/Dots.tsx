/** A static working indicator. Text in the byline explains the current state. */
export function Dots({
  tone = "accent",
  className = "",
}: {
  tone?: "accent" | "verify" | "ink";
  className?: string;
}) {
  const color = tone === "verify" ? "bg-verify" : tone === "ink" ? "bg-ink" : "bg-accent";
  return (
    <span role="presentation" aria-hidden className={`inline-flex items-center gap-1 ${className}`}>
      {[0, 1, 2].map((i) => (
        <span key={i} className={`${color} size-1.5 rounded-full`} />
      ))}
    </span>
  );
}
