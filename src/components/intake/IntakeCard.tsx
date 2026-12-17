"use client";
import { signal } from "@/lib/quality";

import { createPortal } from "react-dom";
import {
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
} from "react";
import { ArrowLeft, ArrowRight, Check, PencilSimple, WarningCircle } from "@phosphor-icons/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Button } from "@/components/ui/Button";
import { ComposerSlot, useIntake } from "@/components/quote-context";
import { formatZar } from "@/lib/engine/money";
import {
  ageFromDateOfBirth,
  deriveSteps,
  FIELDS,
  formatIsoDateLong,
  validateStep,
  type FieldId,
  type IntakeAnswers,
  type IntakeValue,
} from "@/lib/intake";
import { duration, ease, press, spring, staggerDelay } from "@/lib/motion";
import { termOptions } from "@/lib/entry-values";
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
      return `${formatIsoDateLong(text)} · age ${ageFromDateOfBirth(text)}`;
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
      .join(" · ");
  }
  if (id === "loanTerm") return `${Number(value)} months`;
  if (id === "selfEmployed") return value === true ? "Yes" : "No";
  return String(value);
}

/** Phone widths: the card sits in the conversation flow instead of the dock,
 * so its fields and buttons scroll with the page and never sit inside a
 * short inner scroller over the composer. */
const NARROW_QUERY = "(max-width: 767px)";
function subscribeNarrow(onChange: () => void): () => void {
  try {
    const query = window.matchMedia(NARROW_QUERY);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  } catch {
    return () => {};
  }
}
function getNarrow(): boolean {
  try {
    return window.matchMedia(NARROW_QUERY).matches;
  } catch {
    return false;
  }
}
function getNarrowServer(): boolean {
  return false;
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
  submitLabel,
}: {
  title: string;
  intro?: string;
  fields: FieldId[];
  submitLabel: string;
}) {
  const { chatId, messageId, onSubmit, onDecline, profile, busy, stated, refillText } = useIntake();
  const slot = useContext(ComposerSlot);
  const narrow = useSyncExternalStore(subscribeNarrow, getNarrow, getNarrowServer);
  // Phones keep the card inline; wider screens fill the docked composer slot.
  const docked = Boolean(slot) && !narrow;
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
  // Answers that are context rather than steps (counts the prompt already
  // stated), shown on review so nothing inferred rides along invisibly.
  const contextEntries = (Object.keys(answers) as FieldId[]).filter(
    (id) => Boolean(FIELDS[id] && answers[id] !== undefined) && !steps.includes(id),
  );
  const lastIndex = Math.max(steps.length - 1, 0);
  const stepIndex = Math.min(Math.max(step, 0), lastIndex);
  const currentId = phase === "form" ? steps[stepIndex] : undefined;
  const currentValue = currentId ? answers[currentId] : undefined;
  const { min, max } = termOptions(refillText);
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
  const helperId = `${baseId}-helper`;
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
    if (docked) sectionRef.current?.scrollTo?.({ top: 0 });
    else sectionRef.current?.scrollIntoView({ block: "nearest" });
  }, [focusKey, docked]);

  const setAnswer = (id: FieldId, value: IntakeValue) => {
    setBusyNotice(false);
    setAnswers((previous) => {
      const next: IntakeAnswers = { ...previous };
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

  const progress = ((stepIndex + 1) / Math.max(steps.length, 1)) * 100;
  // An optional step left blank is a choice, not an unfinished answer, so the
  // primary control says what it will do. Nothing is hidden: the decline link
  // stays below the card.
  const currentEmpty =
    currentValue === undefined ||
    currentValue === null ||
    currentValue === "" ||
    (Array.isArray(currentValue) && currentValue.length === 0);
  const canSkip = Boolean(currentId && !FIELDS[currentId].required && currentEmpty);
  const hasDraft = Boolean(draftKey) && Object.keys(answers).length > 0;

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
        className="flex w-full max-w-[36rem] flex-col gap-1 rounded-row border border-line/60 bg-shell px-4 py-3.5 shadow-rest"
      >
        <h2 id={titleId} className="flex items-center gap-2 text-callout font-semibold text-ink">
          <Check aria-hidden className="size-4 shrink-0 text-accent" weight="bold" />
          {title}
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
      className={
        docked
          ? "relative flex max-h-[min(50dvh,28rem)] w-full flex-col gap-3 overflow-y-auto overscroll-contain px-3 pb-2"
          : "relative z-10 flex w-full max-w-[36rem] scroll-mb-44 flex-col gap-4 rounded-card border border-line bg-shell p-card shadow-rest sm:p-card-md"
      }
    >
      <header className="flex flex-col gap-1">
        <h2 id={titleId} className="text-title-3 font-bold text-ink">
          {title}
        </h2>
        {intro && <p className="max-w-[58ch] text-footnote text-ink-muted">{intro}</p>}
        <p className="text-caption text-ink-subtle">
          Used only to price this comparison. No account or phone number needed, and nothing is sent
          to a provider.
        </p>
      </header>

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
            {(steps.length > 1 || !FIELDS[currentId].required) && (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-3 text-caption text-ink-subtle">
                  <span className="tabular-nums">
                    {steps.length > 1 && (
                      <>
                        Step {stepIndex + 1} of {steps.length}
                        {!FIELDS[currentId].required && " · Optional"}
                      </>
                    )}
                    {steps.length <= 1 && !FIELDS[currentId].required && <span>Optional</span>}
                  </span>
                  {hasDraft && (
                    <span className="inline-flex shrink-0 items-center gap-1">
                      <Check aria-hidden className="size-3" weight="bold" />
                      Saved in this tab
                    </span>
                  )}
                </div>
                {steps.length > 1 && (
                  <div aria-hidden className="h-1 w-full overflow-hidden rounded-full bg-muted">
                    <motion.div
                      className="h-full w-full origin-left rounded-full bg-accent-fill"
                      animate={{ scaleX: progress / 100 }}
                      transition={reduce ? { duration: 0 } : spring.snappy}
                    />
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-col">
              <h3
                ref={headingRef}
                tabIndex={-1}
                className="scroll-mt-24 text-title-3 font-bold text-ink outline-none"
              >
                {FIELDS[currentId].question}
              </h3>
              <p id={helperId} className="mt-1 max-w-[58ch] text-footnote text-ink-muted">
                {FIELDS[currentId].helper}
              </p>

              <div className="mt-3.5">
                <IntakeField
                  key={currentId}
                  question={refillText}
                  id={currentId}
                  value={currentValue}
                  answers={answers}
                  onChange={(value) => setAnswer(currentId, value)}
                  describedBy={`${helperId}${showError ? ` ${errorId}` : ""}`}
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
            </div>

            <div className="flex items-center gap-2 pt-1">
              {stepIndex > 0 && (
                <Button
                  variant="ghost"
                  onClick={back}
                  disabled={declined || submitted}
                  icon={<ArrowLeft aria-hidden className="size-4" weight="bold" />}
                >
                  Back
                </Button>
              )}
              <Button
                fullWidth
                onClick={advance}
                disabled={declined || submitted}
                className="flex-1"
                icon={<ArrowRight aria-hidden className="size-4" weight="bold" />}
              >
                {canSkip ? "Skip for now" : stepIndex === steps.length - 1 ? "Review" : "Continue"}
              </Button>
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
            <h3 className="text-title-3 font-bold text-ink">No extra details needed</h3>
            <div className="flex items-center gap-2 pt-1">
              <Button
                fullWidth
                onClick={() => {
                  setDirection(1);
                  setPhase("review");
                }}
                className="flex-1"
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
                Review · {steps.length} {steps.length === 1 ? "detail" : "details"}
              </p>
            </div>

            <div>
              <h3
                ref={headingRef}
                tabIndex={-1}
                className="scroll-mt-24 text-title-3 font-bold text-ink outline-none"
              >
                Check your details
              </h3>
              <p className="mt-1 max-w-wide text-footnote text-ink-subtle">
                Used for this comparison only. Nothing is sent to a provider.
              </p>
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
                    <p className="mt-0.5 break-words text-footnote font-medium text-ink">
                      {formatAnswer(id, answers[id])}
                    </p>
                  </div>
                  <motion.button
                    type="button"
                    onClick={() => editStep(index)}
                    disabled={declined || submitted}
                    whileTap={declined || submitted ? undefined : press}
                    transition={spring.snappy}
                    aria-label={`Edit ${FIELDS[id].label}`}
                    className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-control px-2.5 text-caption font-medium text-accent transition-colors duration-short ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-accent-soft disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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
                        <p className="mt-0.5 break-words text-footnote font-medium text-ink">
                          {formatAnswer(id, answers[id])}
                        </p>
                      </div>
                    </motion.li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex items-center gap-2 pt-1">
              <Button
                variant="ghost"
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
                className="flex-1"
              >
                <AnimatePresence initial={false} mode="popLayout">
                  <motion.span
                    key={submitted ? "sent" : "submit"}
                    initial={
                      reduce
                        ? { opacity: 0, filter: "blur(0px)" }
                        : { opacity: 0, y: 4, filter: "blur(2px)" }
                    }
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    exit={
                      reduce
                        ? { opacity: 0, filter: "blur(0px)" }
                        : { opacity: 0, y: -4, filter: "blur(2px)" }
                    }
                    transition={{ duration: duration.micro, ease: ease.out }}
                    className="inline-flex items-center gap-1.5"
                  >
                    {submitted ? (
                      <>
                        <Check aria-hidden className="size-4" weight="bold" />
                        Details sent
                      </>
                    ) : (
                      submitLabel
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
            className="inline-flex min-h-11 items-center self-start rounded-control px-1 text-caption font-medium text-ink-muted underline-offset-4 transition-colors duration-short ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            I can&apos;t share these
          </motion.button>
        ))}
    </motion.section>
  );
  if (!slot) return controls;
  if (narrow) {
    return (
      <div className="flex w-full max-w-[36rem] flex-col gap-1">
        <button
          type="button"
          className="inline-flex min-h-11 items-center self-start rounded-control px-1 text-caption font-medium text-accent underline-offset-4 transition-colors duration-short ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          aria-expanded={!typing}
          onClick={() => {
            setTyping(!typing);
            if (!typing) document.getElementById("intent")?.focus();
          }}
        >
          {typing ? "Resume details · " + title : "Type instead"}
        </button>
        <div className="detail-resume" hidden={typing}>
          {controls}
        </div>
      </div>
    );
  }
  return (
    <>
      <button
        type="button"
        className="min-h-11 text-left text-body font-medium text-accent"
        onClick={() => {
          setTyping(false);
          requestAnimationFrame(() =>
            sectionRef.current?.querySelector<HTMLElement>("input,button")?.focus(),
          );
        }}
      >
        {title} · Add a few details
      </button>
      {createPortal(
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={spring.gentle}
          className="mb-1 rounded-input border border-line bg-shell"
          data-docked-intake=""
        >
          <button
            type="button"
            className="min-h-11 w-full px-3 text-left text-callout font-medium text-accent"
            aria-expanded={!typing}
            onClick={() => {
              setTyping(!typing);
              if (!typing) document.getElementById("intent")?.focus();
            }}
          >
            {typing ? "Resume details · " + title : "Type instead"}
          </button>
          <div className="detail-resume" hidden={typing}>
            {controls}
          </div>
        </motion.div>,
        slot,
      )}
    </>
  );
}
