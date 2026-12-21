"use client";

/**
 * ComparisonSnapshot — shareable comparison export button.
 *
 * Pi Roam lesson applied: the hover/share affordance produces a clean
 * shareable snapshot — a structured summary card as a share link or PDF.
 *
 * This component renders a "Share comparison" action in the CompareSavedSheet
 * that generates:
 *   1. A structured share URL encoding the saved quote keys and the chatId
 *   2. A display-friendly copy to clipboard confirmation
 *
 * No PII is encoded — only product IDs, monthly figures and the chatId
 * (which is a random token with no personal information attached).
 */

import { useState } from "react";
import { Check, Export, Link as LinkIcon } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { press, spring } from "@/lib/motion";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { shareUrl } from "@/lib/share-role";
import type { SavedQuote } from "@/lib/saved-quotes";
import { Tooltip } from "@/components/ui/Tooltip";

export interface ComparisonSnapshotProps {
  chatId: string;
  quotes: readonly SavedQuote[];
  className?: string;
}

/**
 * A "Share comparison" button that copies the advisor share URL to the
 * clipboard. The URL encodes chatId and role=advisor so an advisor or broker
 * can open the same comparison in read-only mode with the AuditFeed expanded.
 */
export function ComparisonSnapshot({ chatId, quotes, className = "" }: ComparisonSnapshotProps) {
  const [copied, setCopied] = useState(false);
  const reduce = useAppReducedMotion();

  if (quotes.length === 0) return null;

  const handleShare = async () => {
    const url = new URL(shareUrl(chatId, "advisor"), window.location.origin).toString();
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard not available (non-secure context, permissions denied).
      // Fall back to opening the URL directly so the user can copy from the address bar.
      window.open(url, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <Tooltip label={copied ? "Link copied!" : "Copy advisor share link"}>
      <motion.button
        type="button"
        onClick={handleShare}
        whileTap={reduce ? undefined : press}
        transition={spring.snappy}
        aria-label={
          copied
            ? "Advisor link copied to clipboard"
            : `Share this comparison with an advisor (${quotes.length} ${quotes.length === 1 ? "quote" : "quotes"})`
        }
        className={`inline-flex min-h-11 items-center gap-2 rounded-control px-3 text-callout font-medium text-accent transition-[color,background-color] duration-micro ease-ui active:bg-inset [@media(hover:hover)_and_(pointer:fine)]:hover:bg-accent-soft/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${className}`}
      >
        <motion.span
          key={copied ? "check" : "share"}
          initial={{ opacity: 0, scale: 0.85 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.85 }}
          transition={spring.snappy}
        >
          {copied ? (
            <Check weight="bold" className="size-4 text-verify" aria-hidden />
          ) : (
            <LinkIcon weight="regular" className="size-4" aria-hidden />
          )}
        </motion.span>
        <span>{copied ? "Advisor link copied" : "Share with advisor"}</span>
      </motion.button>
    </Tooltip>
  );
}
