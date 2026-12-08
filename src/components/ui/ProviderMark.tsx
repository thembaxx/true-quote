/**
 * Two letters that read as the provider: word initials, or the first two letters.
 * Exported so Link-style 48px tiles (QuoteRow, ProductComparisonCard) draw
 * the same mark as ProviderMark instead of re-deriving it.
 */
export function providerInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length > 1) return (words[0][0] + words[1][0]).toUpperCase();
  const word = words[0];
  if (word === word.toUpperCase()) return word.slice(0, 3);
  return word.slice(0, 2).toUpperCase();
}

/**
 * A provider's mark in a squircle, drawn from its name. No network request is
 * made: the mark is decorative, and the provider name is always adjacent as
 * text, so a logo fetch would only cost privacy and bandwidth.
 */
export function ProviderMark({ name, className = "size-5" }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center overflow-hidden rounded-mini text-ink-subtle ${className}`}
    >
      <span className="text-[10px] font-semibold leading-none tracking-[-0.02em]">
        {providerInitials(name)}
      </span>
    </span>
  );
}
