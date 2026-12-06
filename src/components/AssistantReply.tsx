"use client";

import type { UIMessage } from "ai";
import { Check } from "@phosphor-icons/react";
import { JSONUIProvider, Renderer, buildSpecFromParts, getTextFromParts } from "@json-render/react";
import { registry } from "@/components/registry";
import { ResultSkeleton } from "@/components/cards/ResultSkeleton";
import { UnderwritingAuditFeed } from "@/components/UnderwritingAuditFeed";
import { LiveTuner } from "@/components/live/LiveTuner";
import { VerificationPill } from "@/components/VerificationStrip";
import { StreamingScope } from "@/components/streaming-context";
import { VerifiedScope } from "@/components/verify-context";
import type { Profile } from "@/lib/profile";
import { readableText } from "@/lib/reply-text";
import { keepMoneyTogether } from "@/lib/keep-money";
import { specIsCheckable, verifySpec } from "@/lib/verify/grounding";
import { ease } from "@/lib/motion";
import { motion } from "motion/react";

/** One assistant turn: a short answer, the rate-table work, the cards, the receipt. */
export function AssistantReply({
  message,
  streaming,
  working = false,
  profile,
  halted = false,
  onRetry,
  retrying = false,
}: {
  message: UIMessage;
  streaming: boolean;
  /** A turn still being submitted or run: it must not read as checked. */
  working?: boolean;
  profile: Profile;
  halted?: boolean;
  onRetry?: () => void;
  retrying?: boolean;
}) {
  const text = readableText(getTextFromParts(message.parts));
  const spec = buildSpecFromParts(message.parts);
  // A spec that resolves its own values in the browser cannot be traced, so it is reported
  // and left unrendered rather than shown as though the rate table had backed it.
  const checkable = specIsCheckable(spec);
  // A half-streamed spec reads as missing figures, so only a finished turn is checked.
  const report = spec && !streaming ? verifySpec(spec, message.parts) : null;

  // The server refuses a turn that fails the check, so the UI must not leave a
  // valid-looking card live. Warnings can stay scoped to their product; errors
  // block every lock on the turn.
  const pending = working || streaming;
  const checked = Boolean(report?.ok) && !pending;
  const failedCheck = Boolean(halted || (report && !report.ok));
  const blocked = new Set<string>();
  if (halted) blocked.add("*");
  if (report && !report.ok) blocked.add("*");
  for (const error of report?.errors ?? []) {
    if (error.productId) blocked.add(error.productId);
  }

  return (
    <article className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-subtle">
          True Quote
        </span>
        <span aria-hidden className="h-3 w-px bg-line-strong" />
        <span
          aria-live="polite"
          className={
            "inline-flex items-center gap-1.5 text-caption " +
            (failedCheck ? "text-warn" : checked ? "text-verify" : "text-ink-muted")
          }
        >
          {checked ? (
            <Check aria-hidden className="size-3.5" weight="bold" />
          ) : (
            <span
              aria-hidden
              className={
                failedCheck
                  ? "size-1.5 rounded-full bg-warn"
                  : "size-1.5 animate-pulse rounded-full bg-accent"
              }
            />
          )}
          {pending
            ? streaming
              ? "Pricing the options"
              : "Working"
            : halted
              ? "Stopped before the check finished"
              : report && !report.ok
                ? "This turn did not pass the check"
                : checked
                  ? "Checked against the rate table"
                  : "Answer only · no quote to lock"}
        </span>
      </div>

      {text && (
        <motion.p
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: ease.out }}
          className="max-w-[62ch] text-pretty text-body leading-relaxed text-ink"
        >
          {keepMoneyTogether(text)}
        </motion.p>
      )}

      {/* Real tool calls while the turn is priced; one measured line once it settles. */}
      <UnderwritingAuditFeed message={message} streaming={streaming} />

      {spec && checkable && (
        <VerifiedScope blocked={blocked} turnId={message.id}>
          <StreamingScope streaming={streaming}>
            <JSONUIProvider registry={registry} initialState={spec.state}>
              <Renderer spec={spec} registry={registry} loading={streaming} />
            </JSONUIProvider>
          </StreamingScope>
        </VerifiedScope>
      )}

      {report && <VerificationPill report={report} onRetry={onRetry} retrying={retrying} />}
      <div id={"what-if-" + message.id} className="scroll-mt-20">
        <LiveTuner
          message={message}
          profile={profile}
          verified={!halted && (report ? report.ok : true)}
        />
      </div>
      {streaming && spec && !checkable && <ResultSkeleton />}
    </article>
  );
}
