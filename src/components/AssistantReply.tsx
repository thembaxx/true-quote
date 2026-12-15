"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { spring } from "@/lib/motion";
import { isToolUIPart, type UIMessage } from "ai";
import {
  ArrowClockwise,
  ArrowDown,
  ChatCircleDots,
  Check,
  Info,
  WarningCircle,
} from "@phosphor-icons/react";
import { Dots } from "@/components/ui/Dots";
import { JSONUIProvider, Renderer, buildSpecFromParts, getTextFromParts } from "@json-render/react";
import { AIResponse, AIResponseActions, AIResponseContent } from "@/components/easyui/ai-response";
import { CaveatsCard } from "@/components/cards/CaveatsCard";
import { changedSources } from "@/lib/rate-history";
import { dispatchRefineQuery } from "@/lib/refine-event";
import { OfferPair } from "./OfferPair";
import { DecisionTools } from "@/components/DecisionTools";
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
import { readableText, specHasIntake } from "@/lib/reply-text";

export { specHasIntake };
import { keepMoneyTogether } from "@/lib/keep-money";
import { specIsCheckable, verifySpec } from "@/lib/verify/grounding";
import { resolveRenderedSpec } from "@/lib/deterministic-spec";
import { RepeatCheckOffer } from "@/components/RepeatCheckOffer";
import {
  fingerprintForToolCalls,
  isSavedCheck,
  offerForRecord,
  REPEAT_CHECK_THRESHOLD,
  type CheckFingerprint,
  type SavedChecksState,
  type ToolCallInputs,
} from "@/lib/saved-checks";

/** The device-side saved-checks wiring for one turn, owned by the desk page. */
export interface RepeatCheckBinding {
  state: SavedChecksState;
  /** Only the current turn may offer or confirm a saved check. */
  isCurrent: boolean;
  onRecordTurn: (fingerprint: CheckFingerprint, turnId: string) => void;
  onSave: (key: string) => void;
  onDismiss: (key: string) => void;
  onUndo: (key: string) => void;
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
  repeatCheck,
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
  /** Device-side repeat detection: counts this turn once checked, offers after the receipt. */
  repeatCheck?: RepeatCheckBinding;
}) {
  const intake = useIntake();
  const reduceMotion = useReducedMotion();
  // One clock reading at mount, ample for a 30-day snooze window and free of
  // impure calls during render.
  const [mountedAt] = useState(() => Date.now());
  const text = readableText(getTextFromParts(message.parts));
  // Memoised on the parts identity: during streaming the parts array is a
  // new reference per token, but a finished turn's parts are stable, so the
  // spec walk, the checkability expansion and verifySpec below run once per
  // finished turn rather than once per render of the desk.
  const spec = useMemo(() => buildSpecFromParts(message.parts), [message.parts]);
  // Every priced turn ran on tool inputs. They are stated in the open, from the
  // tool results themselves, so a chip cannot claim a value no engine used.
  const toolCalls = useMemo<ToolCallInputs[]>(() => {
    const calls: ToolCallInputs[] = [];
    for (const part of message.parts) {
      if (!isToolUIPart(part) || part.state !== "output-available") continue;
      const output = part.output;
      if (typeof output !== "object" || output === null || Array.isArray(output)) continue;
      const candidate = (output as { inputs?: unknown }).inputs;
      if (typeof candidate === "object" && candidate !== null && !Array.isArray(candidate)) {
        calls.push({
          tool: part.type.slice("tool-".length),
          inputs: candidate as Record<string, unknown>,
        });
      }
    }
    return calls;
  }, [message.parts]);
  const chips = useMemo(() => assumptionChips(toolCalls.map((call) => call.inputs)), [toolCalls]);
  // The repeatable shape of this turn, for the saved-check offer below. Built
  // from the same tool results the chips read, so it can only name slots an
  // engine really used.
  const checkFingerprint = useMemo(() => fingerprintForToolCalls(toolCalls), [toolCalls]);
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
  // Server-built primacy: on a finished turn the spec of record is resolved
  // by the shared builder — built from the tool results, with any valid
  // model extras grafted on — the same resolution the journal records, so
  // what is shown is what can lock. Keep partial cards out of the interactive tree.
  const pendingEarly = working || streaming;
  const renderedSpec = useMemo(
    () => (pendingEarly ? null : resolveRenderedSpec(spec, message.parts)),
    [spec, message.parts, pendingEarly],
  );
  const renderedCheckable = useMemo(
    () => (renderedSpec ? specIsCheckable(renderedSpec) : false),
    [renderedSpec],
  );
  // A half-streamed spec reads as missing figures, so only a finished turn is checked.
  const report = useMemo(
    () => (renderedSpec && !pendingEarly ? verifySpec(renderedSpec, message.parts) : null),
    [renderedSpec, pendingEarly, message.parts],
  );
  const inline = useMemo(
    () => (renderedSpec && renderedCheckable ? readInlineSummary(renderedSpec) : null),
    [renderedSpec, renderedCheckable],
  );
  const medical = inline?.best?.category === "medical";
  const suggestion =
    medical && /\b(hospital|network)\b/i.test(refillText ?? "")
      ? ["Check hospital network", "Is my hospital covered?"]
      : /\b(afford|budget|limit|monthly cost)\b/i.test(refillText ?? "")
        ? ["Check my budget", "Check my budget"]
        : (inline?.offers.length ?? 0) > 1 &&
            /\b(side by side|trade-offs?|compare these two)\b/i.test(refillText ?? "")
          ? ["See trade-offs", "Side by side"]
          : medical && (inline?.offers.length ?? 0) > 1
            ? ["Explore GP costs", "Can GP visits change the ranking?"]
            : ["Check my budget", "Check my budget"];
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
  const changed = useMemo(
    () => (pending ? [] : changedSources(message.parts)),
    [message.parts, pending],
  );
  const checked =
    !changed.length &&
    Boolean(report?.ok && report.figures > 0) &&
    !pending &&
    !report?.warnings.some((warning) => warning.code === "untraced_prose");
  const failedCheck = Boolean(halted || (report && !report.ok));
  // A finished intake turn is waiting on the person, not checked against a table.
  const awaitingDetails = hasIntake && !pending;

  // Count this turn against its fingerprint once, when it settles checked.
  // The store deduplicates by turn id, so a resume replay or a remount that
  // lands on the same finished turn cannot count it twice.
  useEffect(() => {
    if (!checked || !checkFingerprint || !repeatCheck) return;
    repeatCheck.onRecordTurn(checkFingerprint, message.id);
  }, [checked, checkFingerprint, repeatCheck, message.id]);

  const repeatRecord =
    checkFingerprint && repeatCheck ? repeatCheck.state.records[checkFingerprint.key] : undefined;
  const checkSaved =
    checkFingerprint && repeatCheck ? isSavedCheck(repeatCheck.state, checkFingerprint.key) : false;
  const repeatEligible =
    checkFingerprint && repeatCheck
      ? offerForRecord(repeatCheck.state, checkFingerprint.key, mountedAt)
      : null;
  // Beneath the receipt, on the current turn only, and only once the figures
  // matched: a saved check is never offered off an unverified answer.
  const showCheckOffer = Boolean(
    repeatCheck?.isCurrent && checked && checkFingerprint && (checkSaved || repeatEligible),
  );
  const blocked = useMemo(() => {
    const next = new Set<string>();
    if (halted || changed.length) next.add("*");
    // While the turn streams, the rendered spec is the model's unverified live output:
    // cards may preview, but nothing shortlists until the finished turn verifies.
    if (pending) next.add("*");
    if (report && !report.ok) next.add("*");
    for (const error of report?.errors ?? []) {
      if (error.productId) next.add(error.productId);
    }
    return next;
  }, [halted, pending, report, changed]);

  // A settled turn that streamed nothing (no text, no spec, no tool activity)
  // shows only the badge and an empty column. It is never a checked turn, so
  // it does not belong on the verified path — it gets the retry affordance.
  const emptyTurn = !pending && !text && !spec && !renderedSpec;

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
    ? text
      ? "Writing your reply"
      : spec
        ? "Preparing your comparison"
        : "Reading your question"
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
      <article className="assistant-turn relative flex flex-col gap-4">
        {changed.length > 0 && (
          <p role="status" className="text-body text-catch">
            Rate source changed · {changed.join(", ")}. These figures belong to an earlier
            comparison. Ask again for current terms before choosing.
          </p>
        )}
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0 empty:hidden">
            {(!streaming || !hasToolActivity) && (
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={statusKey}
                  aria-live="polite"
                  initial={{ opacity: 0, y: reduceMotion ? 0 : 3 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={spring.snappy}
                  className={
                    "inline-flex min-h-8 items-center gap-1.5 rounded-full px-2.5 text-caption font-semibold " +
                    (failedCheck
                      ? "bg-warn-soft text-warn"
                      : checked
                        ? "bg-verify-soft text-verify"
                        : "bg-inset text-ink-muted")
                  }
                >
                  {checked ? (
                    <Check aria-hidden className="size-3.5" weight="bold" />
                  ) : failedCheck ? (
                    <WarningCircle aria-hidden className="size-3.5" weight="fill" />
                  ) : pending ? (
                    <Dots tone="accent" />
                  ) : awaitingDetails ? (
                    <ChatCircleDots aria-hidden className="size-3.5 text-accent" weight="duotone" />
                  ) : (
                    <Info aria-hidden className="size-3.5" />
                  )}
                  {statusText}
                </motion.span>
              </AnimatePresence>
            )}
            <AssumptionBar
              call={
                checked &&
                !halted &&
                isLatest &&
                toolCalls.length === 1 &&
                toolCalls[0].tool !== "planHousehold"
                  ? toolCalls[0]
                  : undefined
              }
              chips={chips}
              onChange={onChangeDetails}
              offers={inline?.offers}
            />
          </div>

          {/* Real tool calls while the turn is priced. Once settled the same
              feed renders below the caveats instead: workings on demand after
              the decision aids, not before the answer (flexibility P5). */}
          {streaming && hasToolActivity ? (
            <UnderwritingAuditFeed message={message} streaming={streaming} />
          ) : null}
        </div>

        {emptyTurn && onRetry ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-inset px-4 py-3">
            <p className="text-body text-ink-muted">The reply came back empty.</p>
            <button
              type="button"
              onClick={onRetry}
              disabled={retrying}
              className="inline-flex min-h-11 items-center gap-2 rounded-control px-3 text-body font-medium text-accent transition-colors duration-micro ease-strong-out active:bg-accent-soft disabled:opacity-50 [@media(hover:hover)_and_(pointer:fine)]:enabled:hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <ArrowClockwise aria-hidden className="size-4" />
              {retrying ? "Retrying" : "Retry this reply"}
            </button>
          </div>
        ) : null}

        <VerifiedScope blocked={blocked} turnId={message.id}>
          <StreamingScope streaming={streaming}>
            {/* The reply column is the container the short-answer panel
                measures, so its wide form follows the column, not the window. */}
            <div className="reply-column empty:hidden">
              {text ? (
                <AIResponse
                  content={keepMoneyTogether(text)}
                  status={streaming ? "streaming" : halted ? "cancelled" : "complete"}
                  className="min-w-0"
                  onRegenerate={onRetry && !streaming && !retrying ? onRetry : undefined}
                >
                  <AIResponseContent />
                  {showInline && inline && <InlineResult summary={inline} />}
                  {!pending && <AIResponseActions />}
                </AIResponse>
              ) : (
                showInline && inline && <InlineResult summary={inline} />
              )}
              {showInline && showDeck && inline && !pending && !blocked.has("*") && (
                <div className="flex w-full flex-wrap items-center gap-2">
                  <button
                    type="button"
                    className="inline-flex min-h-11 items-center gap-2 rounded-control px-2 text-body font-medium text-accent transition-colors duration-micro ease-strong-out active:bg-accent-soft [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    onClick={() => {
                      const deck = document.getElementById(deckId);
                      deck?.focus({ preventScroll: true });
                      deck?.scrollIntoView({
                        block: "start",
                        behavior: reduceMotion ? "auto" : "smooth",
                      });
                    }}
                  >
                    Compare all {inline.count} options{" "}
                    <ArrowDown aria-hidden className="size-4" weight="bold" />
                  </button>
                  {checked &&
                    isLatest &&
                    !working &&
                    toolCalls.length === 1 &&
                    toolCalls[0].tool !== "planHousehold" &&
                    inline.offers.every(
                      (o) => o.finePrintCatch && o.category === inline.best?.category,
                    ) && (
                      <button
                        type="button"
                        className="min-h-11 rounded-control bg-accent-fill px-4 text-body font-medium text-on-accent transition-colors duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:bg-accent-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                        onClick={() => dispatchRefineQuery(suggestion[1])}
                      >
                        {suggestion[0]}
                      </button>
                    )}
                  {checked && inline.best && (
                    <OfferPair
                      key={inline.offers.map((o) => o.productId).join("|")}
                      offers={inline.offers}
                      first={inline.best}
                    />
                  )}
                </div>
              )}
            </div>

            {/* One measured slot for placeholder and deck: the height springs
                from the skeleton's to the deck's instead of jumping when the
                real cards replace it (see DeckSlot). The skeleton covers the
                priced turn from tool activity onward — tools running before
                any spec streams, then a spec still resolving — and stays
                away from prose-only turns and decks suppressed for an
                inline summary (checkable specs render or summarise directly). */}
            <DeckSlot skeleton={streaming && (spec || hasToolActivity) ? <ResultSkeleton /> : null}>
              {showDeck && renderedSpec && (
                <div id={deckId} tabIndex={-1} className="scroll-mt-4 focus-visible:outline-accent">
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
          {checked &&
            !failedCheck &&
            inline?.best &&
            inline.offers.every((o) => o.finePrintCatch && !blocked.has(o.productId)) && (
              <DecisionTools
                priority={
                  suggestion[1] === "Side by side"
                    ? "pair"
                    : suggestion[1] === "Can GP visits change the ranking?"
                      ? "gp"
                      : "budget"
                }
                key={message.id + inline.offers.map((o) => o.productId).join("|")}
                storageKey={
                  intake.chatId ? "truequote.gp." + intake.chatId + "." + message.id : undefined
                }
                offers={inline.offers}
                comparable={toolCalls.length === 1 && toolCalls[0].tool !== "planHousehold"}
                inputs={chips.map((chip) => chip.label)}
                caveats={caveats.flatMap((c) => c.items)}
              />
            )}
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
        {!streaming ? <UnderwritingAuditFeed message={message} streaming={streaming} /> : null}
        {showCheckOffer && checkFingerprint && repeatCheck && (
          <RepeatCheckOffer
            label={repeatRecord?.label ?? checkFingerprint.label}
            detail={repeatRecord?.detail ?? checkFingerprint.detail}
            count={repeatRecord?.count ?? REPEAT_CHECK_THRESHOLD}
            saved={checkSaved}
            onSave={() => repeatCheck.onSave(checkFingerprint.key)}
            onDismiss={() => repeatCheck.onDismiss(checkFingerprint.key)}
            onUndo={() => repeatCheck.onUndo(checkFingerprint.key)}
          />
        )}
        <div id={"what-if-" + message.id} className="scroll-mt-4 empty:hidden">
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
