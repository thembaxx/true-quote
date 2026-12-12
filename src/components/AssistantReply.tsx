"use client";

import { useMemo } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { spring } from "@/lib/motion";
import { isToolUIPart, type UIMessage } from "ai";
import { ChatCircleDots, Check, Info, WarningCircle } from "@phosphor-icons/react";
import { Dots } from "@/components/ui/Dots";
import { JSONUIProvider, Renderer, buildSpecFromParts, getTextFromParts } from "@json-render/react";
import { AIResponse, AIResponseActions, AIResponseContent } from "@/components/easyui/ai-response";
import { CaveatsCard } from "@/components/cards/CaveatsCard";
import { InlineResult } from "@/components/InlineResult";
import { OfferDetailProvider } from "@/components/offer-detail-context";
import { OfferDetailSheet } from "@/components/OfferDetailSheet";
import { readInlineSummary } from "@/lib/inline-result";
import { assumptionChips } from "@/lib/assumptions";
import { AssumptionBar } from "@/components/AssumptionBar";
import { registry } from "@/components/registry";
import { ResultSkeleton } from "@/components/cards/ResultSkeleton";
import { DeckSlot } from "@/components/DeckSlot";
import { UnderwritingAuditFeed } from "@/components/UnderwritingAuditFeed";
import { LiveTuner } from "@/components/live/LiveTuner";
import { VerificationPill } from "@/components/VerificationStrip";
import { StreamingScope } from "@/components/streaming-context";
import { VerifiedScope } from "@/components/verify-context";
import { IntakeProvider, useIntake } from "@/components/quote-context";
import type { IntakeAnswers } from "@/lib/intake";
import type { Profile } from "@/lib/profile";
import { readableText } from "@/lib/reply-text";
import { keepMoneyTogether } from "@/lib/keep-money";
import { specIsCheckable, verifySpec } from "@/lib/verify/grounding";
import { resolveRenderedSpec } from "@/lib/deterministic-spec";

/**
 * Whether a built spec asks for details instead of showing priced cards.
 * Shared with the desk page: a turn waiting on this card keeps the run-level
 * error card (and the halted note) off screen, because the form is already
 * the next step and a retry would resend without its answers.
 */
export function specHasIntake(
  spec: { elements: Record<string, { type: string }> } | null | undefined,
): boolean {
  return Boolean(
    spec && Object.values(spec.elements).some((element) => element.type === "IntakeCard"),
  );
}

/** One assistant turn: a short answer, the rate-table work, the cards, the receipt. */
export function AssistantReply({
  message,
  isLatest = false,
  streaming,
  working = false,
  profile,
  halted = false,
  onRetry,
  retrying = false,
  onChangeDetails,
  stated,
  refillText,
}: {
  message: UIMessage;
  /** The newest turn: the only one whose what-if panel stays on the desk. */
  isLatest?: boolean;
  streaming: boolean;
  /** A turn still being submitted or run: it must not read as checked. */
  working?: boolean;
  profile: Profile;
  halted?: boolean;
  onRetry?: () => void;
  retrying?: boolean;
  /** Where the person can edit the details this turn used, when the turn is current. */
  onChangeDetails?: () => void;
  /** Values the person's prompt already stated, seeding any intake card. */
  stated?: IntakeAnswers;
  /** The person's ask for this turn, so an empty deck can refill the composer with it. */
  refillText?: string;
}) {
  const intake = useIntake();
  const reduceMotion = useReducedMotion();
  const blurMask = reduceMotion ? "blur(0px)" : "blur(2px)";
  const text = readableText(getTextFromParts(message.parts));
  // Memoised on the parts identity: during streaming the parts array is a
  // new reference per token, but a finished turn's parts are stable, so the
  // spec walk, the checkability expansion and verifySpec below run once per
  // finished turn rather than once per render of the desk.
  const spec = useMemo(() => buildSpecFromParts(message.parts), [message.parts]);
  // Every priced turn ran on tool inputs. They are stated in the open, from the
  // tool results themselves, so a chip cannot claim a value no engine used.
  const chips = useMemo(() => {
    const inputs: Record<string, unknown>[] = [];
    for (const part of message.parts) {
      if (!isToolUIPart(part) || part.state !== "output-available") continue;
      const output = part.output;
      if (typeof output !== "object" || output === null || Array.isArray(output)) continue;
      const candidate = (output as { inputs?: unknown }).inputs;
      if (typeof candidate === "object" && candidate !== null && !Array.isArray(candidate)) {
        inputs.push(candidate as Record<string, unknown>);
      }
    }
    return assumptionChips(inputs);
  }, [message.parts]);
  // An intake card asks for details; it carries no figures to check.
  const hasIntake = useMemo(() => specHasIntake(spec), [spec]);
  // Tool activity with no spec yet is a priced turn still reading its rate
  // tables: the deck slot shows the card skeleton there too, so the cards
  // land in reserved space instead of pushing the answer down. A prose-only
  // turn has neither spec nor tools and promises no skeleton.
  const hasToolActivity = useMemo(
    () => message.parts.some((part) => isToolUIPart(part)),
    [message.parts],
  );
  // A spec that resolves its own values in the browser cannot be traced, so it is reported
  // and left unrendered rather than shown as though the rate table had backed it.
  const checkable = useMemo(() => specIsCheckable(spec), [spec]);
  // Server-built primacy: on a finished turn the spec of record is resolved
  // by the shared builder — built from the tool results, with any valid
  // model extras grafted on — the same resolution the journal records, so
  // what is shown is what can lock. While streaming, the model's live spec
  // renders as it arrives.
  const pendingEarly = working || streaming;
  const renderedSpec = useMemo(
    () => (pendingEarly ? spec : resolveRenderedSpec(spec, message.parts)),
    [spec, message.parts, pendingEarly],
  );
  const renderedCheckable = useMemo(
    () => (renderedSpec ? specIsCheckable(renderedSpec) : false),
    [renderedSpec],
  );
  // A half-streamed spec reads as missing figures, so only a finished turn is checked.
  const report = useMemo(
    () => (renderedSpec && !streaming ? verifySpec(renderedSpec, message.parts) : null),
    [renderedSpec, streaming, message.parts],
  );
  const inline = useMemo(
    () => (renderedSpec && renderedCheckable ? readInlineSummary(renderedSpec) : null),
    [renderedSpec, renderedCheckable],
  );
  const showInline = Boolean(inline && report?.ok);
  // A projected comparison still needs its full deck. A single offer, a prose
  // answer or a scenario is already complete above, so its card would repeat it.
  const showDeck = Boolean(
    renderedSpec && renderedCheckable && (!showInline || (inline?.best && inline.count > 1)),
  );
  const deckId = `options-${message.id}`;

  // The server refuses a turn that fails the check, so the UI must not leave a
  // valid-looking card live. Warnings can stay scoped to their product; errors
  // block every lock on the turn.
  // "Worth knowing" renders below the verification pill, not in the deck:
  // inside the deck it was a swipe item beside the whole sections (a
  // squashed sliver at the phone edge), and as the receipt's footnote it
  // reads after the matched-figures claim it qualifies. The element stays
  // in the spec for the verifier; the registry renders it nowhere.
  const caveats = useMemo(
    () =>
      (renderedSpec
        ? Object.values(renderedSpec.elements).filter((element) => element.type === "CaveatsCard")
        : []
      ).flatMap((element) => {
        const props = element.props as { title?: string; items?: unknown } | undefined;
        return Array.isArray(props?.items) && props.items.length > 0
          ? [
              {
                title: typeof props.title === "string" ? props.title : undefined,
                items: props.items.filter((item): item is string => typeof item === "string"),
              },
            ]
          : [];
      }),
    [renderedSpec],
  );

  const pending = working || streaming;
  // "Matched" claims every figure traced; an untraced figure in the prose is only a warning
  // (it may be the person's own budget echoed back), so it must not carry the matched claim.
  const checked =
    Boolean(report?.ok && report.figures > 0) &&
    !pending &&
    !report?.warnings.some((warning) => warning.code === "untraced_prose");
  const failedCheck = Boolean(halted || (report && !report.ok));
  // A finished intake turn is waiting on the person, not checked against a table.
  const awaitingDetails = hasIntake && !pending;
  const blocked = useMemo(() => {
    const next = new Set<string>();
    if (halted) next.add("*");
    // While the turn streams, the rendered spec is the model's unverified live output:
    // cards may preview, but nothing shortlists until the finished turn verifies.
    if (pending) next.add("*");
    if (report && !report.ok) next.add("*");
    for (const error of report?.errors ?? []) {
      if (error.productId) next.add(error.productId);
    }
    return next;
  }, [halted, pending, report]);

  const statusKey = pending
    ? streaming
      ? "streaming"
      : "working"
    : halted
      ? "halted"
      : report && !report.ok
        ? "failed"
        : awaitingDetails
          ? "awaiting"
          : checked
            ? "checked"
            : "answer";

  const statusText = pending
    ? streaming
      ? "Pricing"
      : "Working"
    : halted
      ? "Stopped early"
      : report && !report.ok
        ? "Match failed"
        : awaitingDetails
          ? "Waiting for details"
          : checked
            ? "Matched"
            : "Answer only";

  return (
    <OfferDetailProvider>
      <article className="relative flex flex-col gap-5">
        {/* Status and assumptions share one row so the answer starts sooner;
            the audit feed sits below it, and the prose and deck that follow
            get the full section gap. While the turn is pending the row holds
            a 44px minimum — the height the assumptions group (with its
            Adjust button) takes the moment tool outputs land chips — so
            their arrival fills reserved space instead of pushing the feed
            down mid-stream. Below 480px the group wraps the button under
            the chips, so the reservation grows to that two-line height.
            The reservation releases at settle, in the same commit the
            audit feed's collapse spring starts. */}
        <div className="flex flex-col gap-1.5">
          <div
            className={
              "flex flex-wrap items-center gap-x-3 gap-y-1" +
              (pending ? " min-h-11 max-[479px]:min-h-[68px]" : "")
            }
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={statusKey}
                aria-live="polite"
                initial={{ opacity: 0, y: 3, filter: blurMask }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -3, filter: blurMask }}
                transition={spring.snappy}
                className={
                  "inline-flex items-center gap-1.5 text-caption font-medium " +
                  (failedCheck ? "text-warn" : checked ? "text-verify" : "text-ink-muted")
                }
              >
                {checked ? (
                  // The Phosphor check stamps in on the seal spring (plans/016
                  // item 8). Reduced motion: static.
                  reduceMotion ? (
                    <Check aria-hidden className="size-3.5" weight="bold" />
                  ) : (
                    <motion.span
                      aria-hidden
                      className="inline-flex"
                      initial={{ scale: 0.5, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={spring.bouncy}
                    >
                      <Check aria-hidden className="size-3.5" weight="bold" />
                    </motion.span>
                  )
                ) : failedCheck ? (
                  <WarningCircle aria-hidden className="size-3.5" weight="fill" />
                ) : pending ? (
                  <Dots tone="verify" />
                ) : awaitingDetails ? (
                  <ChatCircleDots aria-hidden className="size-3.5 text-accent" weight="duotone" />
                ) : (
                  <Info aria-hidden className="size-3.5" />
                )}
                {statusText}
              </motion.span>
            </AnimatePresence>
            <AssumptionBar chips={chips} onChange={onChangeDetails} />
          </div>

          {/* Real tool calls while the turn is priced; one measured line once it settles. */}
          <UnderwritingAuditFeed message={message} streaming={streaming} />
        </div>

        <VerifiedScope blocked={blocked} turnId={message.id}>
          <StreamingScope streaming={streaming}>
            {/* The reply column is the container the short-answer panel
                measures, so its wide form follows the column, not the window. */}
            <div className="reply-column">
              {text ? (
                <AIResponse
                  content={keepMoneyTogether(text)}
                  status={streaming ? "streaming" : halted ? "cancelled" : "complete"}
                  className="min-w-0"
                  onRegenerate={onRetry && !streaming && !retrying ? onRetry : undefined}
                >
                  <AIResponseContent />
                  {showInline && inline && <InlineResult summary={inline} />}
                  <AIResponseActions />
                </AIResponse>
              ) : (
                showInline && inline && <InlineResult summary={inline} />
              )}
            </div>

            {/* One measured slot for placeholder and deck: the height springs
                from the skeleton's to the deck's instead of jumping when the
                real cards replace it (see DeckSlot). The skeleton covers the
                priced turn from tool activity onward — tools running before
                any spec streams, then a spec still resolving — and stays
                away from prose-only turns and decks suppressed for an
                inline summary (checkable specs render or summarise directly). */}
            <DeckSlot
              skeleton={
                streaming && !checkable && (spec || hasToolActivity) ? <ResultSkeleton /> : null
              }
            >
              {showDeck && renderedSpec && (
                <div id={deckId} className="scroll-mt-4">
                  <IntakeProvider
                    chatId={intake.chatId}
                    messageId={message.id}
                    onSubmit={intake.onSubmit}
                    onDecline={intake.onDecline}
                    profile={intake.profile}
                    busy={intake.busy}
                    stated={stated}
                    refillText={refillText}
                  >
                    <JSONUIProvider registry={registry} initialState={renderedSpec.state}>
                      <Renderer spec={renderedSpec} registry={registry} loading={streaming} />
                    </JSONUIProvider>
                  </IntakeProvider>
                </div>
              )}
            </DeckSlot>
          </StreamingScope>
          <OfferDetailSheet />
        </VerifiedScope>

        {/* The verified pill's slot is reserved while pending (44px, its
            own height) so its arrival at settle fills the space instead of
            pushing the what-if panel down; a failed-check card is taller
            than the reservation and still announces itself by arriving. */}
        {report ? (
          <VerificationPill
            report={report}
            onRetry={onRetry}
            retrying={retrying}
            offers={inline?.offers ?? []}
          />
        ) : pending ? (
          <div aria-hidden className="min-h-11" />
        ) : null}
        {caveats.map((props, index) => (
          <CaveatsCard key={index} title={props.title} items={props.items} />
        ))}
        <div id={"what-if-" + message.id} className="scroll-mt-4">
          <LiveTuner
            message={message}
            profile={profile}
            latest={isLatest}
            verified={!halted && !streaming && (report ? report.ok : true)}
          />
        </div>
      </article>
    </OfferDetailProvider>
  );
}
