"use client";

import { useCallback, useEffect, useState } from "react";
import type { IntakeAnswers } from "@/lib/intake";

export type IntakePhase = "form" | "review";

interface IntakeDraft {
  answers: IntakeAnswers;
  step: number;
  phase: IntakePhase;
  /** Kept so a reload cannot submit the same answers twice. */
  submitted: boolean;
  /** Kept so a reload does not resurrect a declined card as a fresh form. */
  declined?: boolean;
}

function readDraft(key: string | null): IntakeDraft | null {
  if (!key || typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<IntakeDraft>;
    return {
      answers: parsed.answers && typeof parsed.answers === "object" ? parsed.answers : {},
      step: typeof parsed.step === "number" && parsed.step >= 0 ? parsed.step : 0,
      phase: parsed.phase === "review" ? "review" : "form",
      submitted: parsed.submitted === true,
      declined: parsed.declined === true,
    };
  } catch {
    return null;
  }
}

/**
 * Keeps intake answers in this card's own React state and mirrors them to
 * sessionStorage under the chat id and message id. Answers never enter the spec
 * state, so income is not written into the transcript.
 *
 * One turn holds one intake, so the draft is read once when the card mounts:
 * by then the chat id is resolved, and reading it lazily avoids a second render
 * that would briefly overwrite the stored draft with empty answers.
 */
export function useIntakeDraft(key: string | null, seed?: IntakeAnswers) {
  const [initial] = useState(() => readDraft(key));
  const [answers, setAnswers] = useState<IntakeAnswers>(() => {
    const drafted = initial?.answers;
    // A stored draft wins per answer, but the seed still fills what the draft
    // never carried (stated counts a follow-up step depends on), instead of
    // the card reopening with those context answers missing.
    if (drafted && Object.keys(drafted).length > 0) return { ...(seed ?? {}), ...drafted };
    return seed ?? drafted ?? {};
  });
  const [step, setStep] = useState(initial?.step ?? 0);
  const [phase, setPhase] = useState<IntakePhase>(initial?.phase ?? "form");
  const [submitted, setSubmitted] = useState(initial?.submitted ?? false);
  const [declined, setDeclined] = useState(initial?.declined ?? false);

  useEffect(() => {
    if (!key) return;
    try {
      const draft: IntakeDraft = { answers, step, phase, submitted, declined };
      window.sessionStorage.setItem(key, JSON.stringify(draft));
    } catch {
      // A full or refused store only costs the resume, not this view.
    }
  }, [answers, step, phase, submitted, declined, key]);

  const clear = useCallback(() => {
    if (!key) return;
    try {
      window.sessionStorage.removeItem(key);
    } catch {
      // Nothing else to clear.
    }
  }, [key]);

  return {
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
  };
}
