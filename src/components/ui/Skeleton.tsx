"use client";

import { motion } from "motion/react";

/** Adapted from easyui.site "Skeleton" (motion/react, light tokens only). */
export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden className={`relative overflow-hidden rounded-[5px] bg-line/70 ${className}`}>
      <motion.span
        className="absolute inset-0 bg-[linear-gradient(90deg,transparent,var(--color-ink),transparent)] opacity-10"
        initial={{ x: "-100%" }}
        animate={{ x: "100%" }}
        transition={{ duration: 1.6, ease: "linear", repeat: Infinity, repeatDelay: 0.2 }}
      />
    </div>
  );
}
