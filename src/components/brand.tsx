"use client";

/** A paper receipt on a forest tile; the check is the product promise. */
export function BrandMark({ className = "size-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden
      className={"shrink-0 " + className}
    >
      <rect width="32" height="32" rx="4" fill="#0f0f0f" />
      <path
        d="M9 7.5h14v16.4l-2.33-1.5-2.33 1.5-2.34-1.5-2.33 1.5L11.33 22.4 9 23.9V7.5Z"
        fill="#ffffff"
      />
      <path
        d="m12.4 14.8 2.5 2.4 4.8-5.2"
        fill="none"
        stroke="#c7ff2e"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={"font-sans font-semibold tracking-[-0.03em] " + className}>
      True&nbsp;Quote
    </span>
  );
}

export function Brand({ className = "" }: { className?: string }) {
  return (
    <span className={"inline-flex items-center gap-2.5 text-ink " + className}>
      <BrandMark className="size-7" />
      <Wordmark className="text-[1.125rem]" />
    </span>
  );
}

