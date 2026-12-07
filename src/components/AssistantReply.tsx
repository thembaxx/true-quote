"use client";

import type { UIMessage } from "ai";
import { Check } from "@phosphor-icons/react";
import { JSONUIProvider, Renderer, buildSpecFromParts, getTextFromParts } from "@json-render/react";
import { AIResponse, AIResponseActions, AIResponseContent } from "@/components/easyui/ai-response";
import { InlineResult } from "@/components/InlineResult";
import { readInlineSummary } from "@/lib/inline-result";
import { registry } from "@/components/registry";
import { ResultSkeleton } from "@/components/cards/ResultSkeleton";
import { UnderwritingAuditFeed } from "@/components/UnderwritingAuditFeed";
import { LiveTuner } from "@/components/live/LiveTuner";
import { VerificationPill } from "@/components/VerificationStrip";
import { StreamingScope } from "@/components/streaming-context";
import { VerifiedScope } from "@/components/verify-context";
import { IntakeProvider, useIntake } from "@/components/quote-context";
import type { Profile } from "@/lib/profile";
import { readableText } from "@/lib/reply-text";
import { keepMoneyTogether } from "@/lib/keep-money";
import { specIsCheckable, verifySpec } from "@/lib/verify/grounding";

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
  const intake = useIntake();
  const text = readableText(getTextFromParts(message.parts));
  const spec = buildSpecFromParts(message.parts);
  // An intake card asks for details; it carries no figures to check.
  const hasIntake = Boolean(
    spec && Object.values(spec.elements).some((element) => element.type === "IntakeCard"),
  );
  // A spec that resolves its own values in the browser cannot be traced, so it is reported
  // and left unrendered rather than shown as though the rate table had backed it.
  const checkable = specIsCheckable(spec);
  // A half-streamed spec reads as missing figures, so only a finished turn is checked.
  const report = spec && !streaming ? verifySpec(spec, message.parts) : null;
  const inline = spec && checkable ? readInlineSummary(spec) : null;
  const showInline = Boolean(inline && report?.ok);
  // A projected comparison still needs its full deck. A single offer, a prose
  // answer or a scenario is already complete above, so its card would repeat it.
  const showDeck = Boolean(
    spec && checkable && (!showInline || (inline?.best && inline.count > 1)),
  );
  const deckId = `options-${message.id}`;

  // The server refuses a turn that fails the check, so the UI must not leave a
  // valid-looking card live. Warnings can stay scoped to their product; errors
  // block every lock on the turn.
  const pending = working || streaming;
  const checked = Boolean(report?.ok && report.figures > 0) && !pending;
  const failedCheck = Boolean(halted || (report && !report.ok));
  // A finished intake turn is waiting on the person, not checked against a table.
  const awaitingDetails = hasIntake && !pending;
  const blocked = new Set<string>();
  if (halted) blocked.add("*");
  if (report && !report.ok) blocked.add("*");
  for (const error of report?.errors ?? []) {
    if (error.productId) blocked.add(error.productId);
  }

  const showAll = () => {
    const deck = document.getElementById(deckId);
    if (!deck) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    deck.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  };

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
                  : awaitingDetails
                    ? "size-1.5 rounded-full bg-accent"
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
                : awaitingDetails
                  ? "Waiting for your details"
                  : checked
                    ? "Checked against the rate table"
                    : "Answer only · no quote to lock"}
        </span>
      </div>

      {/* Real tool calls while the turn is priced; one measured line once it settles. */}
      <UnderwritingAuditFeed message={message} streaming={streaming} />

      <VerifiedScope blocked={blocked} turnId={message.id}>
        <StreamingScope streaming={streaming}>
          {text ? (
            <AIResponse
              content={keepMoneyTogether(text)}
              status={streaming ? "streaming" : halted ? "cancelled" : "complete"}
              className="min-w-0"
              onRegenerate={onRetry && !streaming && !retrying ? onRetry : undefined}
            >
              <AIResponseContent className="!max-w-[62ch] !py-0 !text-[1.0625rem] !leading-relaxed !tracking-[-0.01em] !text-ink" />
              {showInline && inline && (
                <InlineResult summary={inline} deckId={deckId} onShowAll={showAll} />
              )}
              <AIResponseActions className="!pt-0" />
            </AIResponse>
          ) : (
            showInline && inline && (
              <InlineResult summary={inline} deckId={deckId} onShowAll={showAll} />
            )
          )}

          {showDeck && spec && (
            <div id={deckId} className="scroll-mt-24">
              {showInline && inline && (
                <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-subtle">
                    {inline.count > 1 ? "The options" : "Full workings"}
                  </p>
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-subtle">
                    {inline.count > 0
                      ? `${inline.count} verified ${inline.count === 1 ? "option" : "options"}`
                      : "Checked workings"}
                  </p>
                </div>
              )}
              <IntakeProvider
                chatId={intake.chatId}
                messageId={message.id}
                onSubmit={intake.onSubmit}
              >
                <JSONUIProvider registry={registry} initialState={spec.state}>
                  <Renderer spec={spec} registry={registry} loading={streaming} />
                </JSONUIProvider>
              </IntakeProvider>
            </div>
          )}
        </StreamingScope>
      </VerifiedScope>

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