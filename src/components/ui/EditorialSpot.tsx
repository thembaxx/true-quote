/**
 * Quiet monochrome line spots for empty and gap states. Drawn inline with
 * currentColor so they adapt to porcelain, dark, and high-contrast themes
 * with zero extra network requests.
 */
export function EditorialSpot({
  variant,
  className = "",
}: {
  variant: "saved" | "not-found";
  className?: string;
}) {
  if (variant === "saved") {
    return (
      <svg
        aria-hidden
        viewBox="0 0 88 64"
        fill="none"
        className={`h-14 w-auto text-ink-subtle ${className}`}
      >
        <rect
          x="10"
          y="18"
          width="48"
          height="34"
          rx="8"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeDasharray="3 3"
          opacity="0.55"
        />
        <rect
          x="24"
          y="10"
          width="52"
          height="38"
          rx="9"
          fill="var(--color-shell)"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <line
          x1="34"
          y1="22"
          x2="58"
          y2="22"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
        <line
          x1="34"
          y1="30"
          x2="66"
          y2="30"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          opacity="0.55"
        />
        <line
          x1="34"
          y1="37"
          x2="50"
          y2="37"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          opacity="0.4"
        />
        <path
          d="M66 10v11l-4-2.5L58 21V10"
          fill="var(--color-accent-soft)"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    <svg
      aria-hidden
      viewBox="0 0 88 64"
      fill="none"
      className={`h-14 w-auto text-ink-subtle ${className}`}
    >
      <rect
        x="14"
        y="12"
        width="54"
        height="40"
        rx="8"
        fill="var(--color-shell)"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <line
        x1="14"
        y1="24"
        x2="68"
        y2="24"
        stroke="currentColor"
        strokeWidth="1.25"
        opacity="0.45"
      />
      <line
        x1="36"
        y1="24"
        x2="36"
        y2="52"
        stroke="currentColor"
        strokeWidth="1.25"
        opacity="0.35"
      />
      <line
        x1="22"
        y1="33"
        x2="30"
        y2="33"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity="0.55"
      />
      <line
        x1="22"
        y1="42"
        x2="30"
        y2="42"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity="0.55"
      />
      <line
        x1="43"
        y1="33"
        x2="58"
        y2="33"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeDasharray="3 3"
        opacity="0.6"
      />
      <circle
        cx="64"
        cy="40"
        r="10"
        fill="var(--color-page)"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <line
        x1="71.2"
        y1="47.2"
        x2="77"
        y2="53"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <circle cx="64" cy="40" r="2" fill="currentColor" opacity="0.6" />
    </svg>
  );
}
