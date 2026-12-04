import { Warning } from "@phosphor-icons/react";
import { keepMoneyTogether } from "@/lib/keep-money";

/** Amber callout that surfaces the fine print behind a headline figure. */
export function FinePrintCallout({ text }: { text: string }) {
  return (
    <div
      role="note"
      className="flex flex-col gap-1 rounded-r-[6px] border-l-2 border-warn/60 bg-warn-soft/60 py-2.5 pl-3 pr-2.5"
    >
      <span className="eyebrow flex items-center gap-1.5 text-warn">
        <Warning aria-hidden className="size-3.5 shrink-0" />
        The catch
      </span>
      <p className="text-body text-ink-muted">{keepMoneyTogether(text)}</p>
    </div>
  );
}
