import { BrandMark } from "@/components/brand";
import { Dots } from "@/components/ui/Dots";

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
      className="flex max-w-[34rem] flex-wrap items-center gap-x-2 gap-y-1 text-callout text-ink-muted"
    >
      <span className="inline-flex items-center gap-1.5 font-semibold tracking-tight text-ink">
        <BrandMark className="reply-mark size-7" />
        QuoteDesk
      </span>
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
