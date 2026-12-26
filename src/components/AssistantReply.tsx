"use client";

import { ReplyByline } from "@/components/ReplyByline";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ChartBarHorizontal, CaretRight } from "@phosphor-icons/react";
import { ReadAloud } from "./Voice";
import { replySpeech } from "@/lib/speech";
import { ReplyRecovery } from "./ReplyRecovery";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { motion } from "motion/react";
import { isToolUIPart, type UIMessage } from "ai";
import { ArrowClockwise, ArrowUpRight, CaretDown, WarningCircle } from "@phosphor-icons/react";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { press, spring } from "@/lib/motion";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Disclosure,
} from "@/components/ui/Accordion";
import { RateCardNote, WhyThisPrice } from "./RateCardNote";
import { JSONUIProvider, Renderer, buildSpecFromParts, getTextFromParts } from "@json-render/react";
import { AIResponse, AIResponseActions, AIResponseContent } from "@/components/easyui/ai-response";
import { CaveatsCard } from "@/components/cards/CaveatsCard";
import { dispatchRefineQuery, type ReplyTarget } from "@/lib/refine-event";
import { OfferPair } from "./OfferPair";
import { DecisionTools } from "@/components/DecisionTools";
import { InlineResult } from "@/components/InlineResult";
import { InlineAnswerProvider } from "@/components/inline-answer-context";
import { DecisionAnswer } from "@/components/DecisionAnswer";
import { HouseholdDecision, householdDecisionOutput } from "@/components/HouseholdDecision";
import { productLabel } from "@/lib/categories";
import { terms } from "@/lib/entry-values";
import { OfferDetailProvider } from "@/components/offer-detail-context";
import { OfferDetailSheet } from "@/components/OfferDetailSheet";
import { adjustmentFor } from "@/lib/inline-result";
import { assumptionChips } from "@/lib/assumptions";
import { AssumptionBar } from "@/components/AssumptionBar";
import { NextMoves } from "@/components/NextMoves";
import { QuoteChecklist } from "@/components/QuoteChecklist";
import { providerQuestionsFor } from "@/lib/provider-questions";
import { registry } from "@/components/registry";
import { ResultSkeleton } from "@/components/cards/ResultSkeleton";
import { DeckSlot } from "@/components/DeckSlot";
import { LiveTuner } from "@/components/live/LiveTuner";
import { VerificationPill } from "@/components/VerificationStrip";
import { AuditFeed, type AuditToolCall } from "@/components/cards/AuditFeed";
import { StreamingScope, WidgetStageScope } from "@/components/streaming-context";
import { VerifiedScope } from "@/components/verify-context";
import { IntakeProvider, useIntake } from "@/components/quote-context";
import type { IntakeAnswers } from "@/lib/intake";
import type { Profile } from "@/lib/profile";
import { readableText, replyTextWithBlocks, specHasIntake } from "@/lib/reply-text";
import { TurnStateProvider } from "@/components/turn-state-context";

export { specHasIntake };
const ScenarioExplorer = dynamic(() => import("./ScenarioExplorer"), {
  loading: () => <p role="status">Loading comparison…</p>,
});
import { keepMoneyTogether } from "@/lib/keep-money";
import { formatZar } from "@/lib/engine/money";
import { readAnswerEvidence } from "@/lib/answer-evidence";
import { selectAnswerPlan } from "@/lib/answer-plan";
import { sendGpTelemetry } from "@/lib/gp-telemetry";
import { confirmedAnnualInputs } from "@/lib/annual-handoff";
import type { AnnualRerunRequest } from "@/lib/annual-handoff";
import { viewPolicy } from "@/lib/view-flags";
import { gpPairCohort, resolveGpPair } from "@/lib/gp-comparison";
import { GpSession, AnnualResult } from "./GpSession";

function ResultDetails({ label, children }: { label?: string; children: ReactNode }) {
  const [visited, setVisited] = useState(false);
  if (!label) return <>{children}</>;
  return (
    <Accordion
      type="single"
      collapsible
      className="review-disclosure -mt-4 border-t border-line"
      onValueChange={(value) => {
        if (value) setVisited(true);
      }}
    >
      <AccordionItem value="result">
        <AccordionTrigger className="py-2 text-body font-semibold text-ink">
          {label}
        </AccordionTrigger>
        <AccordionContent>{visited && children}</AccordionContent>
      </AccordionItem>
    </Accordion>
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
  onAnnualRequest,
  onSelectedOffer,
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
  onAnnualRequest?: (request: AnnualRerunRequest) => boolean;
  onSelectedOffer?: (turnId: string, target: ReplyTarget | null) => void;
}) {
  const intake = useIntake();
  const reduceMotion = useAppReducedMotion();
  const rawReplyText = getTextFromParts(message.parts);
  const text = readableText(rawReplyText);
  const interactiveText = replyTextWithBlocks(rawReplyText);
  // Memoised on the parts identity: during streaming the parts array is a
  // new reference per token, but a finished turn's parts are stable, so the
  // spec build and the evidence projection below run once per finished turn
  // rather than once per render of the desk.
  const spec = useMemo(() => buildSpecFromParts(message.parts), [message.parts]);
  // Server-built primacy: on a finished turn the spec of record is resolved by
  // the shared builder — built from the tool results, with any valid model
  // extras grafted on — the same resolution the journal and the page record, so
  // what is shown is what can lock. Keep partial cards out of the tree.
  const pendingEarly = working || streaming;
  // One normalized, read-only projection of the finished turn (answer-evidence):
  // the resolved spec, its check, the offers, the tool inputs, the caveats, the
  // source status and the blocked IDs. Nothing here revives a rejected turn.
  const evidence = useMemo(
    () =>
      readAnswerEvidence({
        parts: message.parts,
        modelSpec: spec,
        pending: pendingEarly,
        halted,
      }),
    [message.parts, spec, pendingEarly, halted],
  );
  // Every priced turn ran on tool inputs. They are stated in the open, from the
  // tool results themselves, so a chip cannot claim a value no engine used.
  const toolCalls = evidence.toolCalls;
  const chips = useMemo(() => assumptionChips(toolCalls.map((call) => call.inputs)), [toolCalls]);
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
  const renderedSpec = evidence.spec;
  const renderedCheckable = evidence.checkable;
  // A half-streamed spec reads as missing figures, so only a finished turn is checked.
  const report = evidence.report;
  const inline = evidence.inline;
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
  // Any medical answer with more than one plan collapses to the same short
  // answer, whether the turn priced a search or a full year.
  const medicalCompact = Boolean(
    showInline && inline?.best?.category === "medical" && inline.offers.length > 1,
  );
  // A projected comparison still needs its full deck. A single offer, a prose
  // answer or a scenario is already complete above, so its card would repeat it.
  const showDeck = Boolean(
    renderedSpec && renderedCheckable && (!showInline || (inline?.best && inline.count > 1)),
  );
  const comparisonTrigger = useRef<HTMLButtonElement>(null);
  const deckId = `options-${message.id}`;
  // The short answer above the deck carries the same price-period toggle when
  // every offer has an annual figure. The deck then drops its duplicate toggle.
  const inlineHasCadence = Boolean(
    showInline &&
    inline?.best &&
    inline.offers.length > 0 &&
    inline.offers.every((offer) => offer.annualTotalZar !== undefined),
  );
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

  // A QuoteCheckCard the model grafted into the deck already shows the
  // checklist; the deterministic flow card below must not duplicate it.
  const specHasQuoteCheck = Boolean(
    renderedSpec &&
    Object.values(renderedSpec.elements).some((element) => element.type === "QuoteCheckCard"),
  );

  const pending = working || streaming;
  // "Matched" claims every figure traced; an untraced figure in the prose is only a warning
  // (it may be the person's own budget echoed back), so it must not carry the matched claim.
  // The source status and the blocked IDs come from the shared evidence, so no
  // view re-derives what may shortlist.
  const changed = evidence.changed;
  const checked =
    !changed.length &&
    Boolean(report?.ok && report.figures > 0) &&
    !pending &&
    !report?.warnings.some((warning) => warning.code === "untraced_prose");
  const failedCheck = Boolean(halted || (report && !report.ok));
  // A finished intake turn is waiting on the person, not checked against a table.
  const awaitingDetails = hasIntake && !pending;

  const blocked = evidence.blocked;

  // The presentation decision for this turn, computed beside the inline summary.
  // A rule-based selector (answer-plan) chooses the view; it never invents a
  // figure, and a presentation failure keeps the existing checked view. The
  // view-specific flag off restores the original reply without rewriting any
  // recorded turn.
  const policy = viewPolicy(message.parts);
  const singleCall = evidence.singleCall;
  const annualInputs = confirmedAnnualInputs(singleCall);
  const budgetValue = singleCall?.inputs.monthlyBudgetZar ?? singleCall?.inputs.maxMonthlyBudgetZar;
  const budget =
    typeof budgetValue === "number" && Number.isFinite(budgetValue) && budgetValue >= 0
      ? budgetValue
      : undefined;
  const [gpRequested, requestGp] = useState(false);
  const selectedGpPair = resolveGpPair(inline?.offers ?? [], {
    blocked,
    firstId: inline?.best?.productId,
  });
  const selectedGpCohort = selectedGpPair.ok
    ? gpPairCohort(selectedGpPair.pair[0], selectedGpPair.pair[1])
    : "incomplete_base";
  const gpPlan = selectAnswerPlan({
    question: gpRequested ? "Compare GP visits" : (refillText ?? null),
    category: inline?.best?.category ?? null,
    offerCount: inline?.offers.length ?? 0,
    pairResolvable: selectedGpPair.ok,
    gpCohort: selectedGpCohort,
    blocked: blocked.has("*"),
    pending: pendingEarly,
    halted,
    verified: checked,
    canReprice: !!annualInputs,
    flagEnabled:
      policy.adaptiveGp &&
      selectedGpCohort === "known_base_reversal" &&
      !!singleCall &&
      ["planMedicalYear", "searchMedicalPlans"].includes(singleCall.tool) &&
      !!inline?.offers.every(
        (o) => o.category === "medical" && !!o.finePrintCatch && !blocked.has(o.productId),
      ),
  });
  const adaptiveGp = gpPlan.plan?.view === "pair";
  // The wider presentation decision beside the GP plan: a stated budget or
  // a "what must I confirm" ask selects its view for any category. It only
  // decides layout; the budget bar reads the same tool inputs the engines
  // priced against, and the checklist derives from the best row's gaps.
  const presentationPlan = selectAnswerPlan({
    question: refillText ?? null,
    category: inline?.best?.category ?? null,
    offerCount: inline?.offers.length ?? 0,
    pairResolvable: medical && (inline?.offers.length ?? 0) > 1,
    blocked: blocked.has("*"),
    pending: pendingEarly,
    halted,
    verified: checked,
    hasBudget: budget !== undefined,
    checklistReady: inline?.best
      ? providerQuestionsFor(
          inline.best.productId,
          inline.best.category,
          inline.best.finePrintCatch,
        ).length > 0
      : false,
    flagEnabled: policy.adaptiveGp && !!singleCall,
  });
  // Coarse pilot telemetry: one idempotent event per finished turn naming the
  // plan reason and view. No question text, figures or household detail; the
  // route revalidates and a replayed render cannot double-count.
  const planView = gpPlan.plan?.view ?? presentationPlan.plan?.view;
  const planReason = gpPlan.plan ? gpPlan.reason : presentationPlan.reason;
  useEffect(() => {
    if (pendingEarly) return;
    sendGpTelemetry({
      event: "plan",
      turnId: message.id,
      ...(intake.chatId ? { chatId: intake.chatId } : {}),
      reason: planReason,
      ...(planView ? { view: planView } : {}),
    });
  }, [message.id, intake.chatId, pendingEarly, planReason, planView]);
  const household = useMemo(() => {
    if (!checked || blocked.has("*") || singleCall?.tool !== "planHousehold") return null;
    const part = message.parts.find((entry) => entry.type === "tool-planHousehold");
    if (!part || !isToolUIPart(part) || part.state !== "output-available") return null;
    const result = householdDecisionOutput.safeParse(part.output);
    return result.success ? result.data : null;
  }, [checked, blocked, singleCall, message.parts]);
  const first = inline?.best;
  // A mixed reply may have independent caveats and result groups. Keep that
  // in the general renderer instead of treating its rows as interchangeable.
  const comparison =
    checked &&
    !blocked.has("*") &&
    first &&
    inline &&
    singleCall &&
    ["searchMedicalPlans", "searchInsuranceQuotes", "calculateCreditOptions"].includes(
      singleCall.tool,
    ) &&
    inline.offers.every(
      (offer) =>
        offer.finePrintCatch &&
        !blocked.has(offer.productId) &&
        offer.category === first.category &&
        productLabel(offer.category, offer.productId) ===
          productLabel(first.category, first.productId),
    )
      ? { first, offers: inline.offers }
      : null;
  // The medical answer collapses to plan, catch, price and two disclosures.
  const medicalComparison = Boolean(comparison && first?.category === "medical");
  const principalZar = singleCall?.inputs.principalZar;
  const termMonths = singleCall?.inputs.termMonths;
  const loan =
    singleCall?.tool === "calculateCreditOptions" &&
    typeof principalZar === "number" &&
    Number.isFinite(principalZar) &&
    principalZar > 0 &&
    typeof termMonths === "number" &&
    Number.isInteger(termMonths) &&
    termMonths >= terms.personal.min &&
    termMonths <= terms.personal.max
      ? { principalZar, termMonths }
      : undefined;
  const checkBudget = budget !== undefined || /\b(afford|budget)\b/i.test(refillText ?? "");
  const comparePair = /\b(side by side|trade-offs?|compare these two)\b/i.test(refillText ?? "");
  const statedVisits = singleCall?.inputs.gpVisitsPerYear;
  const initialVisits =
    typeof statedVisits === "number" && Number.isFinite(statedVisits) ? statedVisits : undefined;
  const composed = Boolean(household || comparison);
  const adjustmentContext =
    checked &&
    (isLatest || adaptiveGp) &&
    (!checkBudget || adaptiveGp) &&
    !household &&
    singleCall &&
    inline &&
    inline.offers.every((o) => !blocked.has(o.productId)) &&
    !blocked.has("*")
      ? adjustmentFor(singleCall, inline.offers)
      : undefined;
  const [exploring, setExploring] = useState(false);
  const scenario =
    checked &&
    !failedCheck &&
    isLatest &&
    !working &&
    !household &&
    singleCall &&
    inline?.best &&
    inline.offers.length &&
    !blocked.has("*") &&
    inline.offers.every(
      (o) =>
        o.finePrintCatch &&
        !blocked.has(o.productId) &&
        o.category === inline.best?.category &&
        productLabel(o.category, o.productId) ===
          productLabel(inline.best.category, inline.best.productId),
    )
      ? (adjustmentFor(singleCall, inline.offers) ??
        (inline.best.category === "medical" && singleCall.tool === "searchMedicalPlans"
          ? { kind: "medical" as const }
          : undefined))
      : undefined;
  const termsOnly =
    scenario?.kind === "credit-card-limit" ||
    scenario?.kind === "credit-card-payoff" ||
    (scenario?.kind === "insurance" && scenario.product === "life");
  const inlineActionsReady =
    !composed && showInline && showDeck && inline && !pending && !blocked.has("*");
  const medicalDeckReady = Boolean(
    medicalComparison &&
    comparison &&
    checked &&
    showDeck &&
    inline &&
    !pending &&
    !blocked.has("*"),
  );
  const collapsibleDeck = Boolean((inlineActionsReady && inline?.best) || medicalDeckReady);
  const [openTurn, setOpenTurn] = useState<string | null>(null);
  const comparisonOpen = collapsibleDeck && openTurn === message.id;
  if (openTurn !== null && !comparisonOpen) setOpenTurn(null);
  useEffect(() => {
    if (!comparisonOpen) return;
    const deck = document.getElementById(deckId);
    deck?.focus({ preventScroll: true });
    deck?.scrollIntoView?.({ block: "start", behavior: reduceMotion ? "instant" : "smooth" });
  }, [comparisonOpen, deckId, reduceMotion]);
  const compareAllAction = inlineActionsReady ? (
    <motion.button
      type="button"
      whileTap={reduceMotion ? undefined : press}
      transition={spring.snappy}
      className="inline-flex w-full min-h-12 items-center justify-center gap-2 text-center rounded-full bg-accent-fill px-4 text-callout font-semibold text-on-accent transition-colors duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:bg-accent-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      ref={comparisonTrigger}
      data-primary-action=""
      aria-expanded={comparisonOpen}
      aria-controls={comparisonOpen ? deckId : undefined}
      onClick={() => setOpenTurn(comparisonOpen ? null : message.id)}
    >
      {comparisonOpen
        ? "Hide full comparison"
        : medicalCompact
          ? `Compare ${inline.count} plans`
          : `Compare all ${inline.count} options`}
      <CaretDown
        aria-hidden
        className={`size-4 shrink-0 motion-safe:transition-transform duration-short ease-ui ${comparisonOpen ? "rotate-180" : ""}`}
        weight="bold"
      />
    </motion.button>
  ) : null;
  // A live adjustment takes the place of a generic follow-up.
  const suggestionAction =
    inlineActionsReady &&
    !adjustmentContext &&
    !medical &&
    checked &&
    isLatest &&
    !working &&
    toolCalls.length === 1 &&
    toolCalls[0].tool !== "planHousehold" &&
    inline.offers.every((o) => o.finePrintCatch && o.category === inline.best?.category) ? (
      <motion.button
        type="button"
        data-secondary-action=""
        whileTap={reduceMotion ? undefined : press}
        transition={spring.snappy}
        className="group inline-flex min-h-11 items-center rounded-full border border-line bg-shell px-4 text-callout font-semibold text-ink transition-colors duration-micro ease-strong-out active:bg-inset [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        onClick={() => dispatchRefineQuery(suggestion[1])}
      >
        {suggestion[0]}
        <ArrowUpRight
          aria-hidden
          className="ml-1.5 size-4 shrink-0 motion-safe:transition-transform duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:group-hover:translate-x-0.5 [@media(hover:hover)_and_(pointer:fine)]:group-hover:-translate-y-0.5"
          weight="bold"
        />
      </motion.button>
    ) : null;
  const sideBySideAction =
    inlineActionsReady && checked && inline.best && !medicalCompact ? (
      <OfferPair
        key={inline.offers.map((o) => o.productId).join("|")}
        offers={inline.offers}
        first={inline.best}
      />
    ) : null;
  const inlineSecondaryAction =
    suggestionAction || sideBySideAction ? (
      <>
        {suggestionAction}
        {sideBySideAction}
      </>
    ) : undefined;

  // A settled turn that streamed nothing (no text, no spec, no tool activity)
  // shows only the badge and an empty column. It is never a checked turn, so
  // it does not belong on the verified path — it gets the retry affordance.
  const emptyTurn = !pending && !text && !interactiveText && !spec && !renderedSpec;

  const saidCurrentPlan =
    /\b(?:my|our)\s+current\s+(?:plan|medical aid|cover|scheme)|currently\s+(?:on|pay|have)|what\s+i\s+pay\s+now|paying\s+now|renewal\b/i.test(
      refillText ?? "",
    );
  const activity = pending
    ? hasToolActivity
      ? toolCalls.length > 0
        ? "Preparing your comparison"
        : "Checking the rate tables"
      : text
        ? "Writing your reply"
        : "Reading your question"
    : undefined;
  const auditFeedNode = hasToolActivity ? (
    <AuditFeed
      parts={message.parts}
      pending={pending}
      toolCalls={toolCalls.map<AuditToolCall>((call) => ({
        tool: call.tool,
        inputs: call.inputs,
        verified: !blocked.has("*") && !blocked.has(call.tool),
        blockedIds: [...blocked].filter((id) => id !== "*" && id !== call.tool),
      }))}
      verified={checked}
      report={report}
      className="-mt-2"
    />
  ) : null;
  const compactInline = medicalCompact && inline?.best ? inline : null;
  const compactBest = compactInline?.best ?? null;
  const compactScenario = compactInline
    ? Boolean(scenario && (!termsOnly || compactInline.offers.length > 1))
    : false;

  return (
    <GpSession
      // The adaptive view is cohort-gated; sharing a pair draft and its guarded
      // typed handoff is not. Give both surfaces the same session whenever a
      // complete annual observation and a resolvable pair are available.
      enabled={Boolean(
        annualInputs && (adaptiveGp || policy.rerun !== undefined || selectedGpPair.ok),
      )}
      turnId={message.id}
      offers={inline?.offers ?? []}
      recorded={annualInputs?.gpVisitsPerYear ?? initialVisits ?? 0}
      request={policy.rerun}
      inputs={annualInputs}
      send={onAnnualRequest}
    >
      <TurnStateProvider turnId={message.id} persistDraft>
        <OfferDetailProvider>
          <article className="assistant-turn relative flex flex-col gap-4">
            <p role="status" aria-live="polite" className="sr-only">
              {!pending && awaitingDetails
                ? "A few details are needed."
                : !pending && checked && inline?.best
                  ? `Answer ready. ${inline.best.provider}, ${inline.best.name}, ${formatZar(inline.best.monthlyZar)} a month.`
                  : !pending && (checked || inline?.offers.length)
                    ? "Answer ready."
                    : ""}
            </p>
            {!awaitingDetails && (
              <ReplyByline
                activity={activity}
                phase={
                  halted
                    ? "stopped"
                    : !pending
                      ? "ready"
                      : hasToolActivity
                        ? "checking"
                        : text
                          ? "writing"
                          : "reading"
                }
                category={showInline ? inline?.best?.category : undefined}
              />
            )}
            {!medicalCompact && auditFeedNode}
            {showInline &&
              inline?.best?.category === "credit" &&
              /\b(?:car loans?|vehicle finance)\b/i.test(refillText ?? "") && (
                <p className="max-w-[34rem] text-callout text-catch">
                  This estimate uses personal loan rates. We don’t have vehicle finance rates.
                </p>
              )}
            {changed.length > 0 && (
              <p role="status" className="text-body text-catch">
                Rate source changed, {changed.join(", ")}. These figures belong to an earlier
                comparison. Ask again for current terms before choosing.
              </p>
            )}
            {!pending && halted ? (
              <p role="status" className="flex items-center gap-2 text-body text-catch">
                <WarningCircle aria-hidden className="size-4" />
                Stopped early
              </p>
            ) : awaitingDetails ? (
              <p role="status" className="sr-only">
                A few details are needed
              </p>
            ) : null}

            {report && !report.ok && (
              <VerificationPill report={report} onRetry={onRetry} retrying={retrying} />
            )}

            {emptyTurn && onRetry ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-body text-ink-muted">The reply came back empty.</p>
                <motion.button
                  type="button"
                  onClick={onRetry}
                  disabled={retrying}
                  whileTap={reduceMotion || retrying ? undefined : press}
                  transition={spring.snappy}
                  className="inline-flex min-h-11 items-center gap-2 rounded-control px-3 text-body font-semibold text-ink transition-colors duration-micro ease-strong-out active:bg-inset disabled:opacity-50 [@media(hover:hover)_and_(pointer:fine)]:enabled:hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <ArrowClockwise aria-hidden className="size-4" />
                  {retrying ? "Generating answer…" : "Generate answer again"}
                </motion.button>
              </div>
            ) : null}

            <VerifiedScope blocked={blocked} turnId={message.id}>
              <WidgetStageScope streaming={streaming} hasToolResults={hasToolActivity}>
                <StreamingScope streaming={streaming}>
                  {/* The reply column is the container the short-answer panel
                measures, so its wide form follows the column, not the window. */}
                  <div className="reply-column space-y-4 empty:hidden">
                    {checked && policy.rerun && (
                      <AnnualResult
                        request={policy.rerun}
                        offers={inline?.offers ?? []}
                        count={annualInputs?.gpVisitsPerYear}
                        inputs={annualInputs}
                      />
                    )}
                    {household ? (
                      <HouseholdDecision
                        key={message.id}
                        output={household}
                        turnId={message.id}
                        onRecheck={isLatest && !retrying ? onRetry : undefined}
                      />
                    ) : comparison ? (
                      <DecisionAnswer
                        key={message.id}
                        {...comparison}
                        turnId={message.id}
                        gp={
                          singleCall?.tool === "searchMedicalPlans" &&
                          (adaptiveGp || (!checkBudget && !comparePair))
                        }
                        initialVisits={initialVisits}
                        adaptiveGp={adaptiveGp}
                        pair={comparePair}
                        loan={!checkBudget && !comparePair ? loan : undefined}
                        insurance={
                          adjustmentContext?.kind === "insurance" ? adjustmentContext : undefined
                        }
                        budget={budget}
                        checkBudget={checkBudget && !comparePair}
                        onSelectedOffer={onSelectedOffer}
                        compact={medicalComparison}
                        comparing={comparisonOpen}
                        compareControlsId={deckId}
                        onCompare={
                          medicalDeckReady
                            ? () => setOpenTurn(comparisonOpen ? null : message.id)
                            : undefined
                        }
                      />
                    ) : null}
                    {composed && text ? (
                      <Accordion
                        type="single"
                        collapsible
                        className="review-disclosure -mt-4 border-t border-line"
                      >
                        <AccordionItem value="written">
                          <AccordionTrigger className="py-2 text-body text-ink">
                            Read the written reply
                          </AccordionTrigger>
                          <AccordionContent>
                            <AIResponse
                              content={keepMoneyTogether(text)}
                              status="complete"
                              className="min-w-0"
                              onRegenerate={onRetry && !retrying ? onRetry : undefined}
                            >
                              <AIResponseContent />
                              <AIResponseActions />
                            </AIResponse>
                          </AccordionContent>
                        </AccordionItem>
                      </Accordion>
                    ) : !composed && text ? (
                      <AIResponse
                        content={keepMoneyTogether(text)}
                        status={streaming ? "streaming" : halted ? "cancelled" : "complete"}
                        className="min-w-0"
                        onRegenerate={onRetry && !streaming && !retrying ? onRetry : undefined}
                      >
                        <AIResponseContent />
                        {showInline && inline && (
                          <InlineResult
                            summary={inline}
                            adjustmentContext={adjustmentContext}
                            primaryAction={compareAllAction}
                            secondaryAction={inlineSecondaryAction}
                            turnId={message.id}
                            adaptiveGp={adaptiveGp}
                            annual={annualInputs}
                            onAnnualRequest={onAnnualRequest}
                            budgetZar={budget}
                          />
                        )}
                        {!pending && <AIResponseActions />}
                      </AIResponse>
                    ) : (
                      !composed &&
                      showInline &&
                      inline && (
                        <InlineResult
                          summary={inline}
                          adjustmentContext={adjustmentContext}
                          primaryAction={compareAllAction}
                          secondaryAction={inlineSecondaryAction}
                          turnId={message.id}
                          adaptiveGp={adaptiveGp}
                          annual={annualInputs}
                          onAnnualRequest={onAnnualRequest}
                          budgetZar={budget}
                        />
                      )
                    )}
                    {gpPlan.reason === "default" && isLatest && annualInputs && !checkBudget && (
                      <button
                        type="button"
                        onClick={() => requestGp(true)}
                        className="min-h-11 text-body font-semibold text-ink"
                      >
                        Choose plans for a GP comparison
                      </button>
                    )}
                    {/* The derived next moves sit inside the answer's flow, under
                  the buttons the model emitted: a finished, checked turn on
                  the desk only, never on a turn that failed its check. */}
                    {!composed &&
                      checked &&
                      isLatest &&
                      !working &&
                      showInline &&
                      inline &&
                      !blocked.has("*") && <NextMoves summary={inline} />}
                    {checked &&
                      isLatest &&
                      presentationPlan.plan?.intent === "quote_checklist" &&
                      inline?.best &&
                      !specHasQuoteCheck && (
                        <QuoteChecklist
                          productId={inline.best.productId}
                          category={inline.best.category}
                          finePrintCatch={inline.best.finePrintCatch}
                        />
                      )}
                    {checked &&
                      !halted &&
                      inline?.best?.category === "medical" &&
                      saidCurrentPlan && (
                        <Link
                          href={`/renewal?from=desk&plan=${encodeURIComponent(inline.best.productId)}`}
                          data-inline-renewal-card=""
                          className="group mt-3 flex min-h-12 w-full items-center justify-between gap-3 rounded-full bg-fill px-4 py-2.5 text-left transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-line/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                        >
                          <span className="min-w-0">
                            <span className="block text-caption font-semibold text-ink">
                              Check 2027 renewal increase
                            </span>
                            <span className="block truncate text-micro text-ink-muted">
                              Compare {inline.best.provider} {inline.best.name} against what you pay
                              now
                            </span>
                          </span>
                          <ArrowUpRight
                            aria-hidden
                            className="size-4 shrink-0 text-ink-muted transition-transform duration-micro ease-ui group-active:translate-x-0.5 [@media(hover:hover)_and_(pointer:fine)]:group-hover:translate-x-0.5"
                          />
                        </Link>
                      )}
                  </div>

                  {/* Reserve room for a priced answer, never for an intake form. */}
                  <DeckSlot
                    skeleton={
                      pending && !hasIntake && (spec || hasToolActivity) ? <ResultSkeleton /> : null
                    }
                  >
                    {!pending &&
                      !halted &&
                      (showDeck || composed) &&
                      (!collapsibleDeck || comparisonOpen) &&
                      renderedSpec && (
                        <ResultDetails
                          label={
                            household
                              ? "See the original household breakdown"
                              : medicalCompact
                                ? undefined
                                : comparison
                                  ? "See all offer details"
                                  : undefined
                          }
                        >
                          <div
                            id={deckId}
                            data-answer-comparison={
                              collapsibleDeck && !medicalDeckReady ? "" : undefined
                            }
                            tabIndex={-1}
                            className="scroll-mt-20 focus-visible:outline-accent"
                          >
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
                              {medicalCompact && comparisonOpen && inline && first && (
                                <OfferPair
                                  key={inline.offers.map((offer) => offer.productId).join("|")}
                                  offers={inline.offers}
                                  first={first}
                                  expanded
                                />
                              )}
                              <ReplyRecovery pending={streaming} question={refillText}>
                                <InlineAnswerProvider
                                  value={{ hasCadence: inlineHasCadence, stacked: collapsibleDeck }}
                                >
                                  <JSONUIProvider
                                    registry={registry}
                                    initialState={renderedSpec.state}
                                  >
                                    <Renderer
                                      spec={renderedSpec}
                                      registry={registry}
                                      loading={streaming}
                                    />
                                  </JSONUIProvider>
                                </InlineAnswerProvider>
                              </ReplyRecovery>
                            </IntakeProvider>
                            {comparisonOpen && (
                              <button
                                type="button"
                                className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 text-center rounded-full border border-line bg-shell text-body font-semibold text-ink transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset"
                                onClick={() => {
                                  setOpenTurn(null);
                                  comparisonTrigger.current?.focus({ preventScroll: true });
                                  comparisonTrigger.current?.scrollIntoView({
                                    block: "center",
                                    behavior: reduceMotion ? "instant" : "smooth",
                                  });
                                }}
                              >
                                <CaretDown aria-hidden className="size-4 rotate-180" />
                                Back to the short answer
                              </button>
                            )}
                          </div>
                        </ResultDetails>
                      )}
                  </DeckSlot>
                </StreamingScope>
              </WidgetStageScope>
              {!medicalCompact &&
                scenario &&
                inline &&
                (!termsOnly || inline.offers.length > 1) && (
                  <div className="w-full max-w-[34rem] rounded-2xl border border-line/70 bg-shell px-4 py-0.5 text-body shadow-rest">
                    <button
                      type="button"
                      aria-expanded={exploring}
                      onClick={() => setExploring(!exploring)}
                      className="flex min-h-14 w-full items-center gap-3 py-2 text-left font-semibold text-ink"
                    >
                      <ChartBarHorizontal aria-hidden className="size-5 shrink-0 text-ink-muted" />
                      {termsOnly
                        ? "Compare offer terms"
                        : scenario.kind === "medical"
                          ? "Explore care costs"
                          : scenario.kind === "insurance"
                            ? "Explore claim costs"
                            : "Compare repayment scenarios"}
                      <CaretRight
                        aria-hidden
                        className={`ml-auto shrink-0 ${exploring ? "rotate-90" : ""}`}
                      />
                    </button>
                    {exploring && (
                      <ScenarioExplorer key={message.id} input={scenario} offers={inline.offers} />
                    )}
                  </div>
                )}
              {!medicalCompact &&
                checked &&
                !failedCheck &&
                inline?.best &&
                inline.offers.every((o) => o.finePrintCatch && !blocked.has(o.productId)) && (
                  <ResultDetails
                    label={composed || collapsibleDeck ? "More comparison tools" : undefined}
                  >
                    {comparison && isLatest && <NextMoves summary={inline} />}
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
                        intake.chatId
                          ? "truequote.gp." + intake.chatId + "." + message.id
                          : undefined
                      }
                      offers={inline.offers}
                      comparable={toolCalls.length === 1 && toolCalls[0].tool !== "planHousehold"}
                      inputs={chips.map((chip) => chip.label)}
                      caveats={caveats.flatMap((c) => c.items)}
                    />
                  </ResultDetails>
                )}
              {!medicalCompact &&
                !pending &&
                !failedCheck &&
                !changed.length &&
                Boolean(text || inline?.offers.length) &&
                (!renderedCheckable || checked) && (
                  <ReadAloud
                    id={message.id}
                    text={replySpeech(
                      text,
                      showInline && inline ? inline.offers : [],
                      caveats.flatMap((c) => c.items),
                    )}
                  />
                )}

              {compactInline && compactBest && (
                <div className="flex w-full max-w-[34rem] flex-col gap-1 text-body">
                  <Disclosure
                    label="How this was priced"
                    className="border-t border-line"
                    triggerClassName="py-3 text-headline text-ink"
                    contentClassName="pb-3"
                  >
                    <div className="flex flex-col gap-4">
                      <RateCardNote productId={compactBest.productId} />
                      <WhyThisPrice offer={compactBest} productId={compactBest.productId} />
                      {auditFeedNode}
                      {caveats.map((props, index) => (
                        <CaveatsCard key={index} title={props.title} items={props.items} />
                      ))}
                      {report?.ok && (
                        <VerificationPill
                          report={report}
                          onRetry={onRetry}
                          retrying={retrying}
                          stale={changed.length > 0}
                          offers={compactInline.offers}
                        />
                      )}
                      {chips.length > 0 && (
                        <AssumptionBar
                          call={
                            checked && !halted && isLatest && singleCall?.tool !== "planHousehold"
                              ? singleCall
                              : undefined
                          }
                          chips={chips}
                          onChange={onChangeDetails}
                          offers={compactInline.offers}
                        />
                      )}
                    </div>
                  </Disclosure>
                  <Disclosure
                    label="More"
                    className="border-t border-line"
                    triggerClassName="py-3 text-headline text-ink"
                    contentClassName="pb-3"
                  >
                    <div className="flex flex-col gap-4">
                      {compactScenario && scenario && (
                        <div className="border-b border-line pb-3">
                          <button
                            type="button"
                            aria-expanded={exploring}
                            onClick={() => setExploring(!exploring)}
                            className="flex min-h-12 w-full items-center gap-3 py-2 text-left text-body font-semibold text-ink"
                          >
                            <ChartBarHorizontal
                              aria-hidden
                              className="size-5 shrink-0 text-ink-muted"
                            />
                            {scenario.kind === "medical"
                              ? "Explore care costs"
                              : scenario.kind === "insurance"
                                ? "Explore claim costs"
                                : "Compare repayment scenarios"}
                            <CaretRight
                              aria-hidden
                              className={`ml-auto shrink-0 ${exploring ? "rotate-90" : ""}`}
                            />
                          </button>
                          {exploring && (
                            <ScenarioExplorer
                              key={message.id}
                              input={scenario}
                              offers={compactInline.offers}
                            />
                          )}
                        </div>
                      )}
                      {comparison && isLatest && <NextMoves summary={compactInline} />}
                      {checked &&
                        !failedCheck &&
                        compactInline.offers.every(
                          (o) => o.finePrintCatch && !blocked.has(o.productId),
                        ) && (
                          <DecisionTools
                            priority={
                              suggestion[1] === "Side by side"
                                ? "pair"
                                : suggestion[1] === "Can GP visits change the ranking?"
                                  ? "gp"
                                  : "budget"
                            }
                            key={
                              message.id + compactInline.offers.map((o) => o.productId).join("|")
                            }
                            storageKey={
                              intake.chatId
                                ? "truequote.gp." + intake.chatId + "." + message.id
                                : undefined
                            }
                            offers={compactInline.offers}
                            comparable={
                              toolCalls.length === 1 && toolCalls[0].tool !== "planHousehold"
                            }
                            inputs={chips.map((chip) => chip.label)}
                            caveats={caveats.flatMap((c) => c.items)}
                          />
                        )}
                      {!pending &&
                        !failedCheck &&
                        !changed.length &&
                        Boolean(text || compactInline.offers.length) && (
                          <ReadAloud
                            id={message.id}
                            text={replySpeech(
                              text,
                              compactInline.offers,
                              caveats.flatMap((c) => c.items),
                            )}
                          />
                        )}
                    </div>
                  </Disclosure>
                </div>
              )}

              <OfferDetailSheet />
            </VerifiedScope>

            {!medicalCompact &&
              caveats.map((props, index) => (
                <CaveatsCard key={index} title={props.title} items={props.items} />
              ))}
            {!medicalCompact && report?.ok && (
              <VerificationPill
                report={report}
                onRetry={onRetry}
                retrying={retrying}
                stale={changed.length > 0}
                offers={household?.parts ?? inline?.offers ?? []}
              />
            )}
            {!medicalCompact && chips.length > 0 && (
              <ResultDetails label="Inputs used">
                <AssumptionBar
                  call={
                    checked && !halted && isLatest && singleCall?.tool !== "planHousehold"
                      ? singleCall
                      : undefined
                  }
                  chips={chips}
                  onChange={onChangeDetails}
                  offers={inline?.offers}
                />
              </ResultDetails>
            )}
            {!medicalCompact && (
              <div id={"what-if-" + message.id} className="scroll-mt-4 empty:hidden">
                <LiveTuner
                  message={message}
                  profile={profile}
                  latest={isLatest}
                  verified={checked && !blocked.has("*")}
                />
              </div>
            )}
          </article>
        </OfferDetailProvider>
      </TurnStateProvider>
    </GpSession>
  );
}
