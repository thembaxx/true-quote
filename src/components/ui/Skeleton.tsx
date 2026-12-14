"use client";

/**
 * Skeleton block with the shared CSS shimmer sweep (plans/016). One
 * keyframe animation for every block instead of a JS loop per block; the
 * global reduced-motion CSS collapses it to its settled state.
 */
export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden className={`relative overflow-hidden rounded-xs bg-line/70 ${className}`}>
      <span className="skeleton-shimmer pointer-events-none absolute inset-0 bg-[linear-gradient(100deg,transparent_30%,var(--color-accent)_50%,transparent_70%)] opacity-10" />
    </div>
  );
}
