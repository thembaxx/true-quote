import { BrandMark } from "@/components/brand";

/** The mark tile and name that head a QuoteDesk turn. */
export function BylineBrand({ markClassName = "" }: { markClassName?: string }) {
  return (
    <span className="inline-flex items-center gap-2 font-semibold tracking-normal text-ink">
      <span className="byline-mark relative grid size-8 shrink-0 place-items-center">
        <BrandMark className={markClassName ? `size-5 ${markClassName}` : "size-5"} />
      </span>
      <span className="byline-name">QuoteDesk</span>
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
      data-reply-active={activity ? "" : undefined}
      data-phase={phase ?? (activity ? "reading" : "ready")}
      className="flex max-w-[34rem] flex-wrap items-center gap-x-2.5 gap-y-1 text-callout text-ink-muted"
    >
      <BylineBrand markClassName="reply-mark" />
      {activity ? (
        <span role="status" aria-atomic="true" className="inline-flex items-center gap-2">
          <span key={activity} className="reply-activity">
            {activity}
          </span>
        </span>
      ) : null}
    </div>
  );
}
