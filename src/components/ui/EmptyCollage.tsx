/**
 * Abstract empty-state preview (plans/017 item 9, after Squint's empty
 * collage): asymmetric radii tiles with no icon and no figure, so a state
 * with nothing to show still reads as designed. Decorative only.
 *
 * The tiles carry miniature bar-and-dot structure at their feet: three
 * blank rounded rectangles read as images that failed to load, while the
 * same shapes with a title bar and a figure bar inside read as tiny
 * cards. The bars are pure background chrome (aria-hidden on the root),
 * never text, so nothing here can be mistaken for a real figure.
 */
export function EmptyCollage({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden className={`flex h-14 w-20 shrink-0 gap-1 ${className}`}>
      <span className="flex flex-[2] flex-col justify-end gap-1.5 rounded-[14px_5px_14px_5px] border border-line/60 bg-inset p-2">
        <span className="h-1.5 w-3/4 rounded-full bg-line-strong/70" />
        <span className="h-1.5 w-1/2 rounded-full bg-line-strong/50" />
        <span className="h-1.5 w-2/3 rounded-full bg-line-strong/60" />
      </span>
      <span className="flex flex-1 flex-col gap-1">
        <span className="flex flex-1 flex-col justify-end gap-1 rounded-[5px_14px_5px_5px] border border-line/60 bg-muted/60 p-1.5">
          <span className="size-1.5 rounded-full bg-line-strong/70" />
          <span className="h-1 w-2/3 rounded-full bg-line-strong/60" />
        </span>
        <span className="flex flex-1 flex-col justify-end gap-1 rounded-[5px_5px_5px_14px] border border-line/60 bg-surface p-1.5">
          <span className="h-2 w-1/2 rounded-full bg-accent/35" />
          <span className="h-1 w-3/4 rounded-full bg-line-strong/60" />
        </span>
      </span>
    </div>
  );
}
