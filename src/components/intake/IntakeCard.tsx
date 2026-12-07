"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  PencilSimple,
  WarningCircle,
} from "@phosphor-icons/react";
import { motion, useReducedMotion } from "motion/react";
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

/**
 * The inline intake card: one question per step, a review, then submit. It is an
 * input, not a quote, so it shows no figures of its own. Answers stay in local
 * state and a sessionStorage draft, never in the spec state.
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
  // A required field is not an error until the person has tried to move on.
  // Otherwise the first screen opens with a red message and a dead button.
  const [attempted, setAttempted] = useState(false);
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

  // A step change moves the reader to the new question heading. The first
  // render is left alone so a restored conversation does not steal focus.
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

      // A count change trims its age list, then answers whose step no longer
      // derives are dropped, such as a loan term after the loan amount is cleared.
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
    if (stepIndex < steps.length - 1) setStep(stepIndex + 1);
    else setPhase("review");
  };

  const back = () => {
    setAttempted(false);
    if (phase === "review") {
      setPhase("form");
      setStep(lastIndex);
      return;
    }
    if (stepIndex > 0) setStep(stepIndex - 1);
  };

  const editStep = (index: number) => {
    setAttempted(false);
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
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
      animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
      transition={{ duration: duration.short, ease: ease.out }}
      className="flex w-full flex-col gap-2.5 rounded-card border border-line bg-surface-raised p-4 shadow-rest"
    >
      <header className="flex flex-col gap-1">
        <h2 id={titleId} className="text-title-3 font-semibold text-ink">
          {title}
        </h2>
        {intro && (
          <p className="max-w-[58ch] text-footnote leading-relaxed text-ink-muted">{intro}</p>
        )}
      </header>

      {phase === "form" && currentId ? (
        <div className="flex flex-col gap-3" onKeyDown={onKeyDown}>
          {(steps.length > 1 || !FIELDS[currentId].required) && (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-3">
                {steps.length > 1 && (
                  <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-subtle">
                    Step {stepIndex + 1} of {steps.length}
                  </p>
                )}
                {!FIELDS[currentId].required && (
                  <span className="ml-auto rounded-full border border-line px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-ink-subtle">
                    Optional
                  </span>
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

          <motion.div
            key={`question:${currentId}`}
            initial={reduce ? { opacity: 0 } : { opacity: 0, x: 12 }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, x: 0 }}
            transition={{ duration: duration.short, ease: ease.out }}
            className="flex flex-col"
          >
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

            <div className="mt-3">
              <IntakeField
                id={currentId}
                value={currentValue}
                answers={answers}
                onChange={(value) => setAnswer(currentId, value)}
                describedBy={`${helperId}${showError ? ` ${errorId}` : ""}`}
                invalid={Boolean(showError)}
              />
            </div>

            {showError && error && (
              <p
                id={errorId}
                aria-live="polite"
                className="mt-2 flex items-start gap-1.5 text-caption text-warn"
              >
                <WarningCircle aria-hidden className="mt-0.5 size-4 shrink-0" weight="fill" />
                <span>{error.message}</span>
              </p>
            )}
          </motion.div>

          <div className="flex items-center gap-2">
            {stepIndex > 0 && (
              <Button
                variant="ghost"
                onClick={back}
                icon={<ArrowLeft aria-hidden className="size-4" weight="bold" />}
              >
                Back
              </Button>
            )}
            <Button
              fullWidth
              onClick={advance}
              disabled={declined}
              className="flex-1"
              icon={<ArrowRight aria-hidden className="size-4" weight="bold" />}
            >
              {stepIndex === steps.length - 1 ? "Review" : "Continue"}
            </Button>
          </div>
        </div>
      ) : phase === "review" ? (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-subtle">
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

          <ul className="flex flex-col rounded-control border border-line px-3">
            {steps.map((id, index) => (
              <li
                key={id}
                className="flex items-start justify-between gap-3 border-b border-line py-2 last:border-0"
              >
                <div className="min-w-0">
                  <p className="text-caption text-ink-subtle">{FIELDS[id].label}</p>
                  <p className="mt-0.5 break-words text-footnote text-ink">
                    {formatAnswer(id, answers[id])}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => editStep(index)}
                  aria-label={`Edit ${FIELDS[id].label}`}
                  className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-control px-2 text-caption font-medium text-accent transition-colors duration-short hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <PencilSimple aria-hidden className="size-3.5" />
                  Edit
                </button>
              </li>
            ))}
          </ul>

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              onClick={back}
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
        </div>
      ) : null}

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
