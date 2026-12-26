"use client";
import { signal } from "@/lib/quality";

import { useContext, useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { ArrowLeft, ArrowRight, Check, PencilSimple, WarningCircle } from "@phosphor-icons/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { BylineBrand } from "@/components/ReplyByline";
import { Button } from "@/components/ui/Button";
import { ActiveIntake, useIntake } from "@/components/quote-context";
import { formatZar } from "@/lib/engine/money";
import {
  ageFromDateOfBirth,
  deriveSteps,
  FIELDS,
  isPickerField,
  choiceLabel,
  formatIsoDateLong,
  validateStep,
  type FieldId,
  type IntakeAnswers,
  type IntakeValue,
} from "@/lib/intake";
import { duration, ease, press, spring, staggerDelay } from "@/lib/motion";
import { termOptions } from "@/lib/entry-values";
import { FieldHint } from "@/components/ui/FieldHint";

import { IntakeField } from "./IntakeField";
import { useIntakeDraft } from "./useIntakeDraft";

/** Profile values already set in this tab, for the fields this card asks. Defaults that were never chosen (0 children, 1 adult) stay unanswered. */
function seedFromProfile(
  profile: ReturnType<typeof useIntake>["profile"],
  fields: readonly FieldId[],
): IntakeAnswers {
  if (!profile) return {};
  const seeded: IntakeAnswers = {};
  for (const id of fields) {
    const key = FIELDS[id]?.profileKey;
    if (!key) continue;
    const raw = profile[key];
    if (id === "dateOfBirth" && typeof raw === "string" && raw) seeded.dateOfBirth = raw;
    else if (id === "monthlyIncome" && typeof raw === "number" && raw > 0)
      seeded.monthlyIncome = raw;
    else if (id === "province" && typeof raw === "string" && raw) seeded.province = raw;
    else if (id === "children" && typeof raw === "number" && raw > 0) seeded.children = raw;
    else if (id === "adults" && typeof raw === "number" && raw > 1) seeded.adults = raw;
    else if (id === "chronicSpend" && typeof raw === "number" && raw > 0) seeded.chronicSpend = raw;
    else if (id === "selfEmployed" && raw === true) seeded.selfEmployed = true;
  }
  // The ages control counts its inputs from the children answer, so a card
  // that asks only for child ages still needs the count as context.
  if (
    fields.includes("childAges") &&
    typeof profile.children === "number" &&
    profile.children > 0
  ) {
    seeded.children = profile.children;
  }
  return seeded;
}

/**
 * Values the person's prompt already stated, over the profile seed: what they
 * just said wins over what an earlier turn saved. They are context, not
 * steps: the counts stay out of the questions but feed the controls that
 * depend on them, such as how many child-age inputs to show.
 */
function seedFromStated(
  profile: ReturnType<typeof useIntake>["profile"],
  fields: readonly FieldId[],
  stated?: IntakeAnswers,
): IntakeAnswers {
  const seeded = seedFromProfile(profile, fields);
  if (!stated) return seeded;
  for (const [rawId, value] of Object.entries(stated)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value) && value.length === 0) continue;
    (seeded as Record<string, unknown>)[rawId] = value;
  }
  return seeded;
}

/** Answers a dependent step reads, kept even when they are not steps themselves. */
const DEPENDENT_CONTEXT: Partial<Record<FieldId, readonly FieldId[]>> = {
  childAges: ["children"],
  loanTerm: ["loanAmount"],
};

function formatAnswer(id: FieldId, value: IntakeValue): string {
  if (value === undefined || value === null || value === "") return "Not provided";

  if (id === "dateOfBirth") {
    const text = String(value);
    try {
      return `${formatIsoDateLong(text)}, age ${ageFromDateOfBirth(text)}`;
    } catch {
      return text;
    }
  }
  if (
    id === "monthlyIncome" ||
    id === "chronicSpend" ||
    id === "sumInsured" ||
    id === "loanAmount" ||
    id === "cardBalance" ||
    id === "cardPayment" ||
    id === "cardLimit"
  ) {
    return formatZar(Number(value));
  }
  if (id === "children") {
    const count = Number(value);
    return `${count} ${count === 1 ? "child" : "children"}`;
  }
  if (id === "adults") {
    const count = Number(value);
    return `${count} ${count === 1 ? "adult" : "adults"}`;
  }
  if (id === "childAges") {
    if (!Array.isArray(value) || value.length === 0) return "Not provided";
    return value
      .map((age, index) => `Child ${index + 1}: ${typeof age === "number" ? age : "no age"}`)
      .join(", ");
  }
  if (isPickerField(id)) return choiceLabel(id, value) ?? String(value);
  if (id === "loanTerm") return `${Number(value)} months`;
  if (id === "selfEmployed") return value === true ? "Yes" : "No";
  return String(value);
}

const stepVariants = {
  enter: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? 22 : -22,
  }),
  center: {
    opacity: 1,
    x: 0,
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? -22 : 22,
    // The system's response snaps; only the arrival is allowed to spring.
    transition: { duration: duration.micro, ease: ease.out },
  }),
};

/**
 * The inline intake card: directional one-question-per-step flow, review list,
 * and submit. Answers stay in local state and a sessionStorage draft, never in
 * the spec state.
 */
export function IntakeCard({
  title,
  intro,
  fields,
}: {
  title: string;
  intro?: string;
  fields: FieldId[];
  /** Kept in the catalog for older cards; the end action always reads Show prices. */
  submitLabel?: string;
}) {
  const { chatId, messageId, onSubmit, onDecline, profile, busy, stated, refillText } = useIntake();
  const active = useContext(ActiveIntake);
  const picker = fields.find(isPickerField);
  const [typing, setTyping] = useState(false);
  const draftKey = chatId && messageId ? `truequote.intake.${chatId}.${messageId}` : null;
  const safeFields = fields.filter((id) => Boolean(FIELDS[id]));
  const {
    answers,
    setAnswers,
    step,
    setStep,
    phase,
    setPhase,
    submitted,
    setSubmitted,
    declined,
    setDeclined,
    clear,
  } = useIntakeDraft(draftKey, seedFromStated(profile, safeFields, stated));
  const steps = deriveSteps(safeFields, answers);
  // Only values the person previously saved are prefilled; each one is
  // labelled as saved instead of looking like something they just answered.
  const savedValues = Object.fromEntries(
    safeFields
      .map((id) => [id, seedFromProfile(profile, [id])[id]] as const)
      .filter((entry) => entry[1] !== undefined),
  ) as IntakeAnswers;
  const isSaved = (id: FieldId) =>
    savedValues[id] !== undefined &&
    JSON.stringify(savedValues[id]) === JSON.stringify(answers[id]);
  // Answers that are context rather than steps (counts the prompt already
  // stated), shown on review so nothing inferred rides along invisibly.
  const contextEntries = (Object.keys(answers) as FieldId[]).filter(
    (id) => Boolean(FIELDS[id] && answers[id] !== undefined) && !steps.includes(id),
  );
  const lastIndex = Math.max(steps.length - 1, 0);
  const stepIndex = Math.min(Math.max(step, 0), lastIndex);
  const currentId = phase === "form" ? steps[stepIndex] : undefined;
  const selectedLabel = picker && choiceLabel(picker, answers[picker]);
  const comparisonTitle = selectedLabel
    ? selectedLabel + (picker === "insuranceProduct" ? " cover" : "")
    : title;
  const picking = currentId && isPickerField(currentId);
  const productQuestion = selectedLabel ?? refillText;
  const currentValue = currentId ? answers[currentId] : undefined;
  const { min, max } = termOptions(productQuestion);
  const checkField = (id: FieldId, value: IntakeValue) =>
    id === "loanTerm" && typeof value === "number" && (value < min || value > max)
      ? { message: "Enter a term between " + min + " and " + max + " months." }
      : validateStep(id, value, answers);
  const error = currentId ? checkField(currentId, currentValue) : null;
  const [attempted, setAttempted] = useState(false);
  // Shown when the desk refused a send because a run is in flight: the card
  // stays open either way, but the tap must say why nothing left.
  const [busyNotice, setBusyNotice] = useState(false);
  const [direction, setDirection] = useState(1);
  const showError = attempted && error;

  const reduce = useReducedMotion();
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const errorId = `${baseId}-error`;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const focusKey = `${phase}:${stepIndex}`;
  const lastFocusKey = useRef(focusKey);
  // Declining is a local dead end: the card stops asking and sends nothing it
  // would have had to guess. The state lives in the persisted draft (useIntakeDraft),
  // so a reload shows the same collapsed card instead of a fresh form.

  const sectionRef = useRef<HTMLElement>(null);

  // The refusal that raised the notice has cleared once the desk is idle:
  // retire the message so a later send is not explained by a stale busy run.
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- clearing a stale refusal notice when the desk idles
    if (!busy) setBusyNotice(false);
  }, [busy]);

  useEffect(() => {
    if (lastFocusKey.current === focusKey) return;
    lastFocusKey.current = focusKey;
    headingRef.current?.focus();
    // Reveal the step's controls above the docked composer (the section's
    // scroll margin reserves that height), instead of leaving the primary
    // button sitting under the frosted bar until the person scrolls.
    sectionRef.current?.scrollIntoView?.({ block: "nearest" });
  }, [focusKey]);

  const setAnswer = (id: FieldId, value: IntakeValue) => {
    setBusyNotice(false);
    setAnswers((previous) => {
      const next: IntakeAnswers = { ...previous };
      if ((id === "loanProduct" || id === "creditProduct") && value !== previous[id]) {
        delete next.loanAmount;
        delete next.loanTerm;
      }
      if (value === undefined || value === null || value === "") delete next[id];
      else (next as Record<string, unknown>)[id] = value;

      const nextSteps = deriveSteps(safeFields, next);
      const keep = new Set<FieldId>(nextSteps);
      for (const stepId of nextSteps) {
        for (const contextId of DEPENDENT_CONTEXT[stepId] ?? []) keep.add(contextId);
      }
      // Values the prompt already stated are context too: they ride along on
      // submit instead of being dropped the first time a step is answered.
      for (const key of Object.keys(stated ?? {}) as FieldId[]) keep.add(key);
      for (const key of Object.keys(next) as FieldId[]) {
        if (!keep.has(key)) delete next[key];
      }
      // Reducing the child count must shrink the stored ages with it: the ages control
      // renders only the first `children` inputs, so a longer stored list would fail
      // validation against a visibly complete step with no way to see why.
      if (Array.isArray(next.childAges) && typeof next.children === "number") {
        if (next.childAges.length > next.children) {
          next.childAges = next.childAges.slice(0, next.children);
        }
      }
      return next;
    });
  };

  const reviewing = useRef(false);
  const advance = () => {
    if (declined) return;
    setAttempted(true);
    if (!currentId || error) {
      requestAnimationFrame(() => {
        const box = headingRef.current?.parentElement;
        (
          box?.querySelector<HTMLElement>('[aria-invalid="true"]') ??
          box?.querySelector<HTMLElement>("input,button")
        )?.focus();
      });
      return;
    }
    const kind =
      currentId === "loanTerm"
        ? "term"
        : FIELDS[currentId].control === "money"
          ? "money"
          : "detail";
    if (currentValue !== undefined) signal(`${kind}-${attempted ? "corrected" : "accepted"}`);
    setAttempted(false);
    setDirection(1);
    if (reviewing.current) {
      const missing = steps.findIndex((id) => checkField(id, answers[id]) !== null);
      if (missing === -1) {
        reviewing.current = false;
        setPhase("review");
      } else setStep(missing);
      return;
    }
    if (stepIndex < steps.length - 1) setStep(stepIndex + 1);
    else setPhase("review");
  };

  const back = () => {
    if (declined || submitted) return;
    setAttempted(false);
    setDirection(-1);
    if (phase === "review") {
      setPhase("form");
      setStep(lastIndex);
      return;
    }
    if (stepIndex > 0) setStep(stepIndex - 1);
  };

  const editStep = (index: number) => {
    if (declined || submitted) return;
    setAttempted(false);
    setDirection(-1);
    reviewing.current = true;
    setStep(index);
    setPhase("form");
  };

  const allValid = steps.every((id) => checkField(id, answers[id]) === null);

  const submit = () => {
    if (submitted || declined || !allValid) return;
    // The desk refuses while another turn streams (returns false): the card then stays
    // open and unsent rather than collapsing onto answers that never left, and the
    // notice says so instead of letting the tap look dead. On acceptance
    // the draft is kept, marked sent, so a reload cannot send them a second time.
    if (onSubmit(answers) === false) {
      setBusyNotice(true);
      return;
    }
    setBusyNotice(false);
    setSubmitted(true);
  };

  const decline = () => {
    if (declined || submitted) return;
    if (onDecline?.() === false) {
      setBusyNotice(true);
      return;
    }
    clear();
    setAnswers({});
    setDeclined(true);
  };

  // Keyboard-driven advances (Enter in a field, Space/Enter on the step
  // buttons) land instantly; pointer advances keep the spring slide. The
  // capture handlers on the section root set this before the change renders.
  const [keyboardAdvance, setKeyboardAdvance] = useState(false);
  const stepTransition = reduce
    ? { duration: duration.micro, ease: ease.out }
    : keyboardAdvance
      ? { duration: 0 }
      : spring.gentle;

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.nativeEvent.isComposing || event.key !== "Enter" || event.shiftKey) return;
    if ((event.target as HTMLElement).tagName !== "INPUT") return;
    event.preventDefault();
    setKeyboardAdvance(true);
    advance();
  };

  // The loan term appears once a valid amount is entered. Keep the
  // progress and action stable while a person types the first digit.
  const stepCount =
    steps.length + Number(currentId === "loanAmount" && !steps.includes("loanTerm"));
  const progress = ((stepIndex + 1) / Math.max(stepCount, 1)) * 100;
  // An optional step left blank is a choice, not an unfinished answer, so the
  // primary control says what it will do. Nothing is hidden: the decline link
  // stays below the card.
  const currentEmpty =
    currentValue === undefined ||
    currentValue === null ||
    currentValue === "" ||
    (Array.isArray(currentValue) && currentValue.length === 0);
  const canSkip = Boolean(currentId && !FIELDS[currentId].required && currentEmpty);

  // Once the answers are sent (or the person declines), the card has done its
  // work: it collapses to one line in the transcript instead of keeping the
  // whole form on screen above the answer it produced. The shared values
  // themselves ride in the transcript's details summary beside it.
  if (submitted || declined) {
    return (
      <motion.section
        aria-labelledby={titleId}
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10 }}
        animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
        transition={spring.gentle}
        className="flex w-full max-w-[36rem] flex-wrap items-center gap-x-2 gap-y-1 py-1"
      >
        <h2 id={titleId} className="flex items-center gap-2 text-callout font-semibold text-ink">
          <Check aria-hidden className="size-4 shrink-0 text-verify" weight="bold" />
          {comparisonTitle}
        </h2>
        <p role="status" className="text-footnote text-ink-muted">
          {declined
            ? "Details skipped. Nothing was priced from this card."
            : "Shared for this comparison."}
        </p>
      </motion.section>
    );
  }

  const controls = (
    <motion.section
      ref={sectionRef}
      onPointerDownCapture={() => setKeyboardAdvance(false)}
      onKeyDownCapture={(event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key === "Enter" || event.key === " ") setKeyboardAdvance(true);
      }}
      aria-labelledby={titleId}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10 }}
      animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
      transition={spring.gentle}
      // relative + z-10: the date/select popovers open upward over the
      // previous turn when the field sits low, and the card's own stacking
      // level must carry them above it (measured: the user bubble otherwise
      // paints over the popover header). Still below the desk header (z-40)
      // and dock (z-20), which the popover fit math treats as occluders.
      className="relative z-10 flex w-full scroll-mb-44 flex-col gap-3 text-body"
    >
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <h2
            id={titleId}
            className={picking ? "sr-only" : "text-footnote font-semibold text-ink-muted"}
          >
            {comparisonTitle}
          </h2>
          {currentId && (stepCount > 1 || !FIELDS[currentId].required) && (
            <p className="flex items-center gap-2 text-caption tabular-nums text-ink-muted">
              {stepCount > 1 && (
                <span>
                  Step {stepIndex + 1} of {stepCount}
                </span>
              )}
              {!FIELDS[currentId].required && <span>Optional</span>}
            </p>
          )}
        </div>
        {phase === "form" && stepCount > 1 && (
          <div
            role="progressbar"
            aria-label="Details progress"
            aria-valuemin={1}
            aria-valuemax={stepCount}
            aria-valuenow={stepIndex + 1}
            className="h-1 overflow-hidden rounded-full bg-inset"
          >
            <motion.div
              className="h-full origin-left rounded-full bg-ink"
              animate={{ scaleX: progress / 100 }}
              transition={reduce ? { duration: 0 } : spring.snappy}
            />
          </div>
        )}
        {intro && <FieldHint label={comparisonTitle} text={intro} />}
      </header>

      {phase === "form" && (
        <p data-intake-trust="" className="max-w-wide text-footnote text-ink-subtle">
          Used for this comparison only. Nothing is sent to a provider.
        </p>
      )}

      <AnimatePresence mode="popLayout" custom={direction} initial={false}>
        {phase === "form" && currentId ? (
          <motion.div
            key={`step:${currentId}`}
            custom={direction}
            variants={reduce ? undefined : stepVariants}
            initial={reduce ? { opacity: 0 } : "enter"}
            animate={reduce ? { opacity: 1 } : "center"}
            exit={reduce ? { opacity: 0 } : "exit"}
            transition={stepTransition}
            className="flex flex-col gap-4"
            onKeyDown={onKeyDown}
          >
            <div className="flex items-start gap-1">
              <h3
                ref={headingRef}
                tabIndex={-1}
                className="scroll-mt-24 text-balance text-title-3 font-semibold tracking-normal text-ink outline-none"
              >
                {FIELDS[currentId].question}
              </h3>
              <FieldHint label={FIELDS[currentId].question} text={FIELDS[currentId].helper} />
            </div>
            {isSaved(currentId) && (
              <p className="text-footnote text-ink-muted">
                Saved from your details. Change it if anything is different.
              </p>
            )}

            <div className="mt-3.5">
              <IntakeField
                key={currentId}
                question={productQuestion}
                id={currentId}
                value={currentValue}
                answers={answers}
                onChange={(value) => setAnswer(currentId, value)}
                describedBy={showError ? errorId : undefined}
                invalid={Boolean(showError)}
              />
            </div>

            <AnimatePresence initial={false}>
              {showError && error && (
                <motion.p
                  id={errorId}
                  aria-live="polite"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: duration.micro, ease: ease.out }}
                  className="mt-2.5 flex items-start gap-1.5 text-footnote text-warn"
                >
                  <WarningCircle aria-hidden className="mt-0.5 size-4 shrink-0" weight="fill" />
                  <span>{error.message}</span>
                </motion.p>
              )}
            </AnimatePresence>

            <div className={picking && !currentValue ? "hidden" : "flex items-center gap-2"}>
              {stepIndex > 0 && (
                <button
                  type="button"
                  onClick={back}
                  disabled={declined || submitted}
                  className="inline-flex min-h-11 items-center gap-1 rounded-full px-3 text-body font-semibold text-ink-muted disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <ArrowLeft aria-hidden className="size-4" weight="bold" />
                  Back
                </button>
              )}
              {canSkip ? (
                <button
                  type="button"
                  onClick={advance}
                  disabled={declined || submitted}
                  className="min-h-11 flex-1 rounded-full px-3 text-body font-semibold text-ink-muted underline-offset-4 disabled:opacity-50 [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  Skip for now
                </button>
              ) : (
                <Button
                  fullWidth
                  onClick={advance}
                  disabled={declined || submitted}
                  className="flex-1 rounded-full px-3 font-semibold"
                  icon={<ArrowRight aria-hidden className="size-4" weight="bold" />}
                >
                  {stepIndex === stepCount - 1 ? "Review" : "Continue"}
                </Button>
              )}
            </div>
          </motion.div>
        ) : phase === "form" && steps.length === 0 ? (
          <motion.div
            key="nothing-to-add"
            custom={direction}
            variants={reduce ? undefined : stepVariants}
            initial={reduce ? { opacity: 0 } : "enter"}
            animate={reduce ? { opacity: 1 } : "center"}
            exit={reduce ? { opacity: 0 } : "exit"}
            transition={stepTransition}
            className="flex flex-col gap-4"
          >
            <h3 className="text-title-3 font-semibold text-ink">No extra details needed</h3>
            <div className="flex items-center gap-2 pt-1">
              <Button
                fullWidth
                onClick={() => {
                  setDirection(1);
                  setPhase("review");
                }}
                className="flex-1 rounded-full px-3 font-semibold"
                icon={<ArrowRight aria-hidden className="size-4" weight="bold" />}
              >
                Review
              </Button>
            </div>
          </motion.div>
        ) : phase === "review" ? (
          <motion.div
            key="review-phase"
            custom={direction}
            variants={reduce ? undefined : stepVariants}
            initial={reduce ? { opacity: 0 } : "enter"}
            animate={reduce ? { opacity: 1 } : "center"}
            exit={reduce ? { opacity: 0 } : "exit"}
            transition={stepTransition}
            className="flex flex-col gap-4"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="text-caption text-ink-subtle">
                Review, {steps.length} {steps.length === 1 ? "detail" : "details"}
              </p>
            </div>

            <div>
              <h3
                ref={headingRef}
                tabIndex={-1}
                className="scroll-mt-24 text-balance text-title-3 font-semibold tracking-normal text-ink outline-none"
              >
                Check your details
              </h3>
            </div>

            <ul className="flex flex-col rounded-row border border-line/60 bg-inset px-3.5">
              {steps.map((id, index) => (
                <motion.li
                  key={id}
                  initial={reduce ? { opacity: 0 } : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: duration.short,
                    ease: ease.out,
                    delay: staggerDelay(index),
                  }}
                  className="flex items-start justify-between gap-3 border-b border-line py-2.5 last:border-0"
                >
                  <div className="min-w-0">
                    <p className="text-caption text-ink-subtle">{FIELDS[id].label}</p>
                    <p className="mt-0.5 break-words text-footnote font-semibold text-ink">
                      {formatAnswer(id, answers[id])}
                    </p>
                    {isSaved(id) && (
                      <p className="mt-1 text-caption text-ink-subtle">Saved from your details</p>
                    )}
                  </div>
                  <motion.button
                    type="button"
                    onClick={() => editStep(index)}
                    disabled={declined || submitted}
                    whileTap={declined || submitted ? undefined : press}
                    transition={spring.snappy}
                    aria-label={`Edit ${FIELDS[id].label}`}
                    className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-control px-2.5 text-caption font-semibold text-ink-muted transition-colors duration-short ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    <PencilSimple aria-hidden className="size-3.5" />
                    Edit
                  </motion.button>
                </motion.li>
              ))}
            </ul>

            {contextEntries.length > 0 && (
              <div>
                <p className="text-caption text-ink-subtle">Already given</p>
                <ul className="mt-1.5 flex flex-col rounded-row border border-line/60 bg-inset px-3.5">
                  {contextEntries.map((id, index) => (
                    <motion.li
                      key={id}
                      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: duration.short,
                        ease: ease.out,
                        delay: staggerDelay(index),
                      }}
                      className="flex items-start justify-between gap-3 border-b border-line py-2.5 last:border-0"
                    >
                      <div className="min-w-0">
                        <p className="text-caption text-ink-subtle">{FIELDS[id].label}</p>
                        <p className="mt-0.5 break-words text-footnote font-semibold text-ink">
                          {formatAnswer(id, answers[id])}
                        </p>
                        {isSaved(id) && (
                          <p className="mt-1 text-caption text-ink-subtle">
                            Saved from your details
                          </p>
                        )}
                      </div>
                    </motion.li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex items-center gap-2 pt-1">
              <Button
                variant="ghost"
                className="px-2 sm:px-4"
                onClick={back}
                disabled={declined || submitted}
                icon={<ArrowLeft aria-hidden className="size-4" weight="bold" />}
              >
                Back
              </Button>
              <Button
                fullWidth
                onClick={submit}
                disabled={submitted || declined || !allValid}
                className="flex-1 rounded-full px-2 font-semibold"
              >
                <AnimatePresence initial={false} mode="popLayout">
                  <motion.span
                    key={submitted ? "sent" : "submit"}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: reduce ? 0 : 0.15, ease: ease.out }}
                    className="inline-flex items-center gap-1.5"
                  >
                    {submitted ? (
                      <>
                        <Check aria-hidden className="size-4" weight="bold" />
                        Details sent
                      </>
                    ) : (
                      "Show prices"
                    )}
                  </motion.span>
                </AnimatePresence>
              </Button>
            </div>

            {submitted && (
              <p role="status" className="text-caption text-ink-muted">
                Sent.
              </p>
            )}
          </motion.div>
        ) : null}
      </AnimatePresence>

      {busyNotice && !submitted && !declined && (
        <p role="status" className="flex items-start gap-1.5 text-footnote text-ink-muted">
          <WarningCircle aria-hidden className="mt-0.5 size-4 shrink-0 text-catch" weight="fill" />
          <span>
            Nothing was sent: a comparison is still running. Wait for it to finish, then send these
            details. Your answers are kept here.
          </span>
        </p>
      )}

      {!submitted &&
        phase !== null &&
        (declined ? (
          <p role="status" className="text-footnote text-ink-muted">
            Skipped. Nothing was priced.
          </p>
        ) : (
          <motion.button
            type="button"
            onClick={decline}
            whileTap={press}
            transition={spring.snappy}
            className="-my-1 inline-flex min-h-11 items-center self-center rounded-control px-1 text-caption font-semibold text-ink-muted underline-offset-4 transition-colors duration-short ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {picking ? "Skip this question" : <>I can&apos;t share these</>}
          </motion.button>
        ))}
    </motion.section>
  );
  if (!active) return controls;
  return (
    <div className="flex w-full max-w-[36rem] flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <BylineBrand />
        <button
          type="button"
          className="inline-flex min-h-11 items-center self-start rounded-control px-1 text-caption font-semibold text-ink-muted underline-offset-4 transition-colors duration-short ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          aria-expanded={!typing}
          onClick={() => {
            setTyping(!typing);
            if (!typing) document.getElementById("intent")?.focus();
          }}
        >
          {typing ? "Resume details, " + title : "Type instead"}
        </button>
      </div>
      <div className="detail-resume" hidden={typing}>
        {controls}
      </div>
    </div>
  );
}
