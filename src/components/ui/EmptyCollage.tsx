/**
 * Abstract empty-state preview (plans/017 item 9, after Squint's empty
 * collage): asymmetric radii tiles with no icon and no figure, so a state
 * with nothing to show still reads as designed. Decorative only.
 */
export function EmptyCollage({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden className={`flex h-14 w-20 shrink-0 gap-1 ${className}`}>
      <span className="flex-[2] rounded-[14px_5px_14px_5px] border border-line/60 bg-inset" />
      <span className="flex flex-1 flex-col gap-1">
        <span className="flex-1 rounded-[5px_14px_5px_5px] border border-line/60 bg-muted/60" />
        <span className="flex-1 rounded-[5px_5px_5px_14px] border border-line/60 bg-surface" />
      </span>
    </div>
  );
}
