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

import { useEffect, useRef, useState } from "react";
import { Check } from "@phosphor-icons/react/dist/csr/Check";
import { Link as LinkIcon } from "@phosphor-icons/react/dist/csr/Link";
import { AnimatePresence, motion } from "motion/react";
import { press, spring } from "@/lib/motion";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { shareUrl } from "@/lib/share-role";
import { comparisonSharePath } from "@/lib/comparison-share";
import type { SavedQuote } from "@/lib/saved-quotes";
import { Tooltip } from "@/components/ui/Tooltip";

export interface ComparisonSnapshotProps {
  chatId: string;
  quotes: readonly SavedQuote[];
  className?: string;
}

/** Fallback copy path when Clipboard API is unavailable (e.g., restricted iframe). */
function copyFallback(text: string): boolean {
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    area.style.pointerEvents = "none";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

/**
 * A "Share comparison" button that copies a stateless link to the clipboard.
 * The figures travel in the URL fragment (never sent to the server), so the
 * recipient can read the catch-first comparison without an account, the
 * sender's device or the live session. No household or contact detail enters
 * the link.
 */
export function ComparisonSnapshot({ chatId, quotes, className = "" }: ComparisonSnapshotProps) {
  const [copied, setCopied] = useState(false);
  const [fallbackUrl, setFallbackUrl] = useState<string | null>(null);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reduce = useAppReducedMotion();

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    };
  }, []);

  if (quotes.length === 0) return null;

  const scheduleReset = () => {
    if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    resetTimerRef.current = setTimeout(() => {
      setCopied(false);
      resetTimerRef.current = null;
    }, 2500);
  };

  const handleShare = async () => {
    const path =
      comparisonSharePath(quotes, { chatId, role: "read-only" }) || shareUrl(chatId, "advisor");
    const url = new URL(path, window.location.origin).toString();
    try {
      await navigator.clipboard.writeText(url);
      setFallbackUrl(null);
      setCopied(true);
      scheduleReset();
    } catch {
      if (copyFallback(url)) {
        setFallbackUrl(null);
        setCopied(true);
        scheduleReset();
      } else {
        setCopied(false);
        setFallbackUrl(url);
      }
    }
  };

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <Tooltip label={copied ? "Link copied!" : "Copy advisor share link"}>
        <motion.button
          type="button"
          onClick={handleShare}
          whileTap={reduce ? undefined : press}
          transition={spring.snappy}
          aria-label={
            copied
              ? "Comparison link copied to clipboard"
              : `Share this comparison (${quotes.length} ${quotes.length === 1 ? "quote" : "quotes"})`
          }
          className={`inline-flex min-h-11 items-center gap-2 rounded-control px-3 text-callout font-medium text-accent transition-[color,background-color] duration-micro ease-ui active:bg-inset [@media(hover:hover)_and_(pointer:fine)]:hover:bg-accent-soft/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${className}`}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={copied ? "check" : "share"}
              initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
              animate={reduce ? { opacity: 1 } : { opacity: 1, scale: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
              transition={spring.snappy}
            >
              {copied ? (
                <Check weight="bold" className="size-4 text-verify" aria-hidden />
              ) : (
                <LinkIcon weight="regular" className="size-4" aria-hidden />
              )}
            </motion.span>
          </AnimatePresence>
          <span>{copied ? "Comparison link copied" : "Share comparison"}</span>
        </motion.button>
      </Tooltip>
      {fallbackUrl && (
        <input
          type="text"
          readOnly
          value={fallbackUrl}
          onFocus={(event) => event.currentTarget.select()}
          aria-label="Comparison share link"
          className="min-h-11 w-full max-w-xs rounded-control border border-line-strong bg-shell px-3 text-footnote text-ink"
        />
      )}
    </div>
  );
}
