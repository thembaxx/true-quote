"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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

interface StoredDraft extends IntakeDraft {
  /** Epoch milliseconds when this device draft was last written. */
  savedAt?: number;
}

/** Device drafts expire after a week so an abandoned card is not kept forever. */
export const INTAKE_DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function parseDraft(raw: string | null): StoredDraft | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredDraft>;
    return {
      answers: parsed.answers && typeof parsed.answers === "object" ? parsed.answers : {},
      step: typeof parsed.step === "number" && parsed.step >= 0 ? parsed.step : 0,
      phase: parsed.phase === "review" ? "review" : "form",
      submitted: parsed.submitted === true,
      declined: parsed.declined === true,
      savedAt: typeof parsed.savedAt === "number" ? parsed.savedAt : undefined,
    };
  } catch {
    return null;
  }
}

function readDraft(key: string | null): StoredDraft | null {
  if (!key || typeof window === "undefined") return null;
  try {
    const session = parseDraft(window.sessionStorage.getItem(key));
    if (session) return session;
  } catch {
    // Session storage refused: fall through to the device draft.
  }
  return null;
}

function readDeviceDraft(key: string | null): StoredDraft | null {
  if (!key || typeof window === "undefined") return null;
  try {
    const stored = parseDraft(window.localStorage.getItem(key));
    if (!stored) return null;
    if (stored.savedAt !== undefined && Date.now() - stored.savedAt > INTAKE_DRAFT_TTL_MS) {
      window.localStorage.removeItem(key);
      return null;
    }
    // A finished or declined card is not offered back as a draft.
    if (stored.submitted || stored.declined) return null;
    if (Object.keys(stored.answers).length === 0 && stored.step === 0) return null;
    return stored;
  } catch {
    return null;
  }
}

/**
 * Keeps intake answers in this card's own React state and mirrors them to
 * sessionStorage under the chat id and message id. Answers never enter the spec
 * state, so income is not written into the transcript.
 *
 * A copy with a timestamp also lands in localStorage so load-shedding or a tab
 * close does not lose the answers. That copy is offered back with an explicit
 * resume prompt, never silently restored, and can be cleared by the person.
 *
 * One turn holds one intake, so the draft is read once when the card mounts:
 * by then the chat id is resolved, and reading it lazily avoids a second render
 * that would briefly overwrite the stored draft with empty answers.
 */
export function useIntakeDraft(key: string | null, seed?: IntakeAnswers) {
  const [initial] = useState(() => readDraft(key));
  const [pendingResume, setPendingResume] = useState<StoredDraft | null>(() =>
    initial ? null : readDeviceDraft(key),
  );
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
  const [savedAt, setSavedAt] = useState<number | null>(
    initial?.savedAt ?? pendingResume?.savedAt ?? null,
  );
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    if (!key) return;
    // Wait for the resume prompt decision so the fresh seed never overwrites
    // the saved device draft before the person chooses.
    if (pendingResume) return;
    const draft: IntakeDraft = { answers, step, phase, submitted, declined };
    const hasAnswers = Object.keys(answers).length > 0;
    try {
      window.sessionStorage.setItem(key, JSON.stringify(draft));
    } catch {
      // A full or refused store only costs the resume, not this view.
    }
    try {
      if (!submitted && !declined && (hasAnswers || step > 0 || phase === "review")) {
        const at = Date.now();
        window.localStorage.setItem(key, JSON.stringify({ ...draft, savedAt: at }));
        // oxlint-disable-next-line react/set-state-in-effect -- recording the autosave timestamp
        setSavedAt(at);
      } else if (submitted || declined) {
        window.localStorage.removeItem(key);
      }
    } catch {
      // A full or refused store only costs the device draft, not this view.
    }
  }, [answers, step, phase, submitted, declined, key, pendingResume]);

  const clear = useCallback(() => {
    if (!key) return;
    try {
      window.sessionStorage.removeItem(key);
    } catch {
      // Nothing else to clear.
    }
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Nothing else to clear.
    }
    setSavedAt(null);
    setPendingResume(null);
  }, [key]);

  /** Accept the device draft: applies it and returns it so the caller can land on the first open step. */
  const resumeDraft = useCallback((): StoredDraft | null => {
    const draft = pendingResume;
    if (!draft) return null;
    setAnswers((previous) => ({ ...(seed ?? {}), ...previous, ...draft.answers }));
    setStep(draft.step);
    setPhase(draft.phase);
    setSubmitted(draft.submitted);
    setDeclined(draft.declined ?? false);
    setPendingResume(null);
    return draft;
  }, [pendingResume, seed]);

  /** Decline the device draft: clears the stored copy and keeps the fresh seed. */
  const dismissResume = useCallback(() => {
    setPendingResume(null);
    if (!key) return;
    try {
      window.localStorage.removeItem(key);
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
    savedAt,
    pendingResume,
    resumeDraft,
    dismissResume,
  };
}
