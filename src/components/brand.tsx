"use client";

import { motion } from "motion/react";
import { spring } from "@/lib/motion";

/** A paper receipt on an obsidian tile; the electric lime check is the product promise. */
export function BrandMark({ className = "size-8" }: { className?: string }) {
  return (
    <motion.span
      whileHover={{ scale: 1.06, rotate: -2 }}
      whileTap={{ scale: 0.95 }}
      transition={spring.snappy}
      className="inline-flex shrink-0"
    >
      <svg viewBox="0 0 32 32" aria-hidden className={"shrink-0 " + className}>
        <rect width="32" height="32" rx="7" fill="#0f0f0f" />
        <path
          d="M9 7.5h14v16.4l-2.33-1.5-2.33 1.5-2.34-1.5-2.33 1.5L11.33 22.4 9 23.9V7.5Z"
          fill="#ffffff"
        />
        <motion.path
          d="m12.4 14.8 2.5 2.4 4.8-5.2"
          fill="none"
          stroke="#c7ff2e"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0.4, opacity: 0.7 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        />
      </svg>
    </motion.span>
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
      <Wordmark className="text-[1.0625rem]" />
    </span>
  );
}
