import { Warning } from "@phosphor-icons/react";

/** Amber callout that surfaces the fine print behind a headline figure. */
export function FinePrintCallout({ text }: { text: string }) {
  return (
    <div
      role="note"
      className="flex gap-2 rounded-lg border border-warn/30 bg-warn/10 p-2.5 text-xs leading-relaxed text-warn"
    >
      <Warning aria-hidden className="mt-0.5 size-3.5 shrink-0 text-warn" />
      <p>
        <span className="font-semibold text-warn">Fine print: </span>
        {text}
      </p>
    </div>
  );
}
