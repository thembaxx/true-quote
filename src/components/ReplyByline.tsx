import { BrandMark } from "@/components/brand";
import { Dots } from "@/components/ui/Dots";

/** The mark tile and name that head a QuoteDesk turn. */
export function BylineBrand({ markClassName = "" }: { markClassName?: string }) {
  return (
    <span className="inline-flex items-center gap-2 font-semibold tracking-tight text-ink">
      <span className="grid size-8 shrink-0 place-items-center rounded-[10px] border border-line/80 bg-shell shadow-[0_1px_2px_rgb(17_17_19_/_0.06)]">
        <BrandMark className={markClassName ? `size-5 ${markClassName}` : "size-5"} />
      </span>
      QuoteDesk
    </span>
  );
}

/** Keep the mark and name in place from submission through the final answer. */
export function ReplyByline({
  activity,
  category,
  phase,
}: {
  activity?: string;
  category?: string;
  phase?: "reading" | "checking" | "writing" | "stopped" | "ready";
}) {
  return (
    <div
      data-quote-byline={category}
      data-phase={phase ?? (activity ? "reading" : "ready")}
      className="flex max-w-[34rem] flex-wrap items-center gap-x-2.5 gap-y-1 text-callout text-ink-muted"
    >
      <BylineBrand markClassName="reply-mark" />
      {activity ? (
        <span role="status" aria-atomic="true" className="inline-flex items-center gap-2">
          <Dots tone="accent" className="shrink-0" />
          <span key={activity} className="reply-activity">
            {activity}
          </span>
        </span>
      ) : category ? (
        <>
          <span aria-hidden>·</span>
          <span>{category === "credit" ? "Credit estimate" : "Comparison"}</span>
        </>
      ) : null}
    </div>
  );
}
