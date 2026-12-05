import { Warning } from "@phosphor-icons/react";
import { keepMoneyTogether } from "@/lib/keep-money";

/** Amber callout that surfaces the fine print behind a headline figure. */
export function FinePrintCallout({ text }: { text: string }) {
  return (
    <div
      role="note"
      className="flex flex-col gap-1 rounded-r-[6px] border-l-2 border-warn/60 bg-warn-soft/60 py-2.5 pl-3 pr-2.5"
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="eyebrow flex items-center gap-1.5 text-warn">
          <Warning aria-hidden className="size-3.5 shrink-0" />
          The catch
        </span>
        <span className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-warn/70">
          Material terms
        </span>
      </div>
      <p className="text-body text-ink-muted">{keepMoneyTogether(text)}</p>
    </div>
  );
}
