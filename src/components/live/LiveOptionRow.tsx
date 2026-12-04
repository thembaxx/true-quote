"use client";

/** One selectable option in the live comparison list. */
export function LiveOptionRow({
  title,
  subtitle,
  amount,
  amountNote,
  selected,
  onSelect,
}: {
  title: string;
  subtitle: string;
  amount: string;
  amountNote?: string;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`flex w-full items-center justify-between gap-3 rounded-lg border p-3 text-left transition-colors duration-150 ease-ui focus-visible:outline-2 focus-visible:outline-accent ${
        selected ? "border-accent/40 bg-accent/[0.04]" : "border-line bg-surface hover:border-accent/40"
      }`}
    >
      <span className="min-w-0">
        <span className="block truncate text-control font-medium text-ink">{title}</span>
        <span className="block truncate text-caption text-ink-subtle">{subtitle}</span>
      </span>
      <span className="shrink-0 text-right">
        <span className="block text-control font-semibold tabular-nums text-ink">{amount}</span>
        {amountNote && <span className="block text-caption text-ink-subtle">{amountNote}</span>}
      </span>
    </button>
  );
}
