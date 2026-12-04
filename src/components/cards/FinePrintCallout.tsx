import { Warning } from "@phosphor-icons/react";

/** Amber callout that surfaces the fine print behind a headline figure. */
export function FinePrintCallout({ text }: { text: string }) {
  return (
    <div
      role="note"
      className="flex gap-2 border-l-2 border-warn/50 bg-warn/5 py-2 pl-3 pr-2 text-xs leading-relaxed text-ink-muted"
    >
      <Warning aria-hidden className="mt-0.5 size-3.5 shrink-0 text-warn" />
      <p>
        <span className="font-semibold text-warn">Fine print: </span>
        {text}
      </p>
    </div>
  );
}
