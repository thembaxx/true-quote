"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  PencilSimple,
  WarningCircle,
} from "@phosphor-icons/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Button } from "@/components/ui/Button";
import { useIntake } from "@/components/quote-context";
import { formatZar } from "@/lib/engine/money";
import {
  ageFromDateOfBirth,
  deriveSteps,
  FIELDS,
  trimDependentAges,
  validateStep,
  type FieldId,
  type IntakeAnswers,
  type IntakeValue,
} from "@/lib/intake";
import { duration, ease, spring } from "@/lib/motion";
import { IntakeField } from "./IntakeField";
import { useIntakeDraft } from "./useIntakeDraft";

function formatAnswer(id: FieldId, value: IntakeValue): string {
  if (value === undefined || value === null || value === "") return "Not provided";

  if (id === "dateOfBirth") {
    const text = String(value);
    try {
      return `${text} · age ${ageFromDateOfBirth(text)}`;
    } catch {
      return text;
    }
  }
  if (id === "monthlyIncome" || id === "chronicSpend" || id === "sumInsured" || id === "loanAmount") {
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
  if (id === "additionalAdultAges" || id === "childAges") {
    if (!Array.isArray(value) || value.length === 0) return "Not provided";
    const isAdultList = id === "additionalAdultAges";
    const noun = isAdultList ? "Adult" : "Child";
    const offset = isAdultList ? 2 : 1;
    return value
      .map((age, index) =>
        typeof age === "number" && Number.isFinite(age)
          ? `${noun} ${index + offset}: ${age}`
          : `${noun} ${index + offset}: no age`,
      )
      .join(" · ");
  }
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
  const { chatId, messageId, onSubmit, onDecline } = useIntake();
  const draftKey = chatId && messageId ? `truequote.intake.${chatId}.${messageId}` : null;
  const { answers, setAnswers, step, setStep, phase, setPhase, clear } =
    useIntakeDraft(draftKey);

  const safeFields = fields.filter((id) => Boolean(FIELDS[id]));
  const steps = deriveSteps(safeFields, answers);
  const lastIndex = Math.max(steps.length - 1, 0);
  const stepIndex = Math.min(Math.max(step, 0), lastIndex);
  const currentId = phase === "form" ? steps[stepIndex] : undefined;
  const currentValue = currentId ? answers[currentId] : undefined;
  const error = currentId ? validateStep(currentId, currentValue, answers) : null;
  const [attempted, setAttempted] = useState(false);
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
  const [submitted, setSubmitted] = useState(false);
  // Declining is a local dead end: the card stops asking and sends nothing it
  // would have had to guess.
  const [declined, setDeclined] = useState(false);

  useEffect(() => {
    if (lastFocusKey.current === focusKey) return;
    lastFocusKey.current = focusKey;
    headingRef.current?.focus();
  }, [focusKey]);

  const setAnswer = (id: FieldId, value: IntakeValue) => {
    setAnswers((previous) => {
      const next: IntakeAnswers = { ...previous };
      if (value === undefined || value === null || value === "") delete next[id];
      else (next as Record<string, unknown>)[id] = value;

      const trimmed = trimDependentAges(next);
      const nextSteps = deriveSteps(safeFields, trimmed);
      for (const key of Object.keys(trimmed) as FieldId[]) {
        if (!nextSteps.includes(key)) delete trimmed[key];
      }
      return trimmed;
    });
  };

  const advance = () => {
    if (declined) return;
    setAttempted(true);
    if (!currentId || error) return;
    setAttempted(false);
    setDirection(1);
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
    setStep(index);
    setPhase("form");
  };

  const allValid = steps.every((id) => validateStep(id, answers[id], answers) === null);

  const submit = () => {
    if (submitted || declined || !allValid) return;
    clear();
    setSubmitted(true);
    onSubmit(answers);
  };

  const decline = () => {
    if (declined || submitted) return;
    clear();
    setDeclined(true);
    onDecline?.();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Enter" || event.shiftKey) return;
    if ((event.target as HTMLElement).tagName !== "INPUT") return;
    event.preventDefault();
    advance();
  };

  const progress = ((stepIndex + 1) / Math.max(steps.length, 1)) * 100;

  return (
    <motion.section
      aria-labelledby={titleId}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10 }}
      animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
      transition={spring.gentle}
      className="card-specular flex w-full flex-col gap-4 rounded-card border border-line bg-surface-raised p-5 sm:p-6"
    >
      <header className="flex flex-col gap-1">
        <h2 id={titleId} className="text-title-3 font-semibold text-ink">
          {title}
        </h2>
        {intro && (
          <p className="max-w-[58ch] text-footnote leading-relaxed text-ink-muted">{intro}</p>
        )}
      </header>

      <AnimatePresence mode="wait" custom={direction} initial={false}>
        {phase === "form" && currentId ? (
          <motion.div
            key={`step:${currentId}`}
            custom={direction}
            variants={reduce ? undefined : stepVariants}
            initial={reduce ? { opacity: 0 } : "enter"}
            animate={reduce ? { opacity: 1 } : "center"}
            exit={reduce ? { opacity: 0 } : "exit"}
            transition={reduce ? { duration: 0.1 } : spring.step}
            className="flex flex-col gap-4"
            onKeyDown={onKeyDown}
          >
            {(steps.length > 1 || !FIELDS[currentId].required) && (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-3 font-mono text-[10.5px] uppercase tracking-[0.1em] text-ink-subtle">
                  {steps.length > 1 && (
                    <span className="tabular-nums">
                      Step {stepIndex + 1} of {steps.length}
                      {!FIELDS[currentId].required && " · Optional"}
                    </span>
                  )}
                  {steps.length <= 1 && !FIELDS[currentId].required && (
                    <span>Optional</span>
                  )}
                </div>
                {steps.length > 1 && (
                  <div aria-hidden className="h-1 w-full overflow-hidden rounded-full bg-muted">
                    <motion.div
                      className="h-full rounded-full bg-accent-fill"
                      animate={{ width: `${progress}%` }}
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
                className="text-title-3 font-semibold text-ink outline-none"
              >
                {FIELDS[currentId].question}
              </h3>
              <p
                id={helperId}
                className="mt-1 max-w-[58ch] text-caption leading-relaxed text-ink-muted"
              >
                {FIELDS[currentId].helper}
              </p>

              <div className="mt-3.5">
                <IntakeField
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
                    className="mt-2.5 flex items-start gap-1.5 text-caption text-warn"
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
                {stepIndex === steps.length - 1 ? "Review" : "Continue"}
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
            transition={reduce ? { duration: 0.1 } : spring.step}
            className="flex flex-col gap-4"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-ink-subtle">
                Review · {steps.length} {steps.length === 1 ? "detail" : "details"}
              </p>
            </div>

            <div>
              <h3
                ref={headingRef}
                tabIndex={-1}
                className="text-title-3 font-semibold text-ink outline-none"
              >
                Check your details
              </h3>
              <p className="mt-1 max-w-[58ch] text-caption leading-relaxed text-ink-muted">
                Check these before we compare.
              </p>
            </div>

            <ul className="flex flex-col rounded-[10px] border border-line bg-surface/60 px-3.5">
              {steps.map((id, index) => (
                <motion.li
                  key={id}
                  initial={reduce ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18, delay: Math.min(index, 5) * 0.03, ease: ease.out }}
                  className="flex items-start justify-between gap-3 border-b border-line py-2.5 last:border-0"
                >
                  <div className="min-w-0">
                    <p className="text-caption text-ink-subtle">{FIELDS[id].label}</p>
                    <p className="mt-0.5 break-words text-footnote font-medium text-ink">
                      {formatAnswer(id, answers[id])}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => editStep(index)}
                    disabled={declined || submitted}
                    aria-label={`Edit ${FIELDS[id].label}`}
                    className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-control px-2.5 text-caption font-medium text-accent transition-colors duration-short hover:bg-accent-soft disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    <PencilSimple aria-hidden className="size-3.5" />
                    Edit
                  </button>
                </motion.li>
              ))}
            </ul>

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
                <motion.span
                  key={submitted ? "sent" : "submit"}
                  initial={reduce ? { opacity: 0 } : { opacity: 0, y: 4 }}
                  animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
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

      {!submitted && phase !== null && (
        declined ? (
          <p role="status" className="text-caption text-ink-muted">
            Skipped. Nothing was priced.
          </p>
        ) : (
          <button
            type="button"
            onClick={decline}
            className="inline-flex min-h-11 items-center self-start rounded-control px-1 text-caption font-medium text-ink-muted underline-offset-4 transition-colors duration-short hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            I can&apos;t share these
          </button>
        )
      )}
    </motion.section>
  );
}
