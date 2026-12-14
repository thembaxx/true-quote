"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { IntakeAnswers } from "@/lib/intake";
import type { Profile } from "@/lib/profile";
import type { SavedQuote } from "@/lib/saved-quotes";

export type QuoteCategory = "medical" | "insurance" | "credit";

/** Product snapshot taken from a tool result when the user locks a quote. */
export interface LockedQuote {
  productId: string;
  category: QuoteCategory;
  provider: string;
  name: string;
  monthlyZar: number;
  /** Issued by the decision endpoint; the sheet needs it to confirm the decision. */
  decisionId?: string;
  /** The visible material terms, carried into the PDF schedule. */
  finePrintCatch?: string;
  /** The live-panel inputs behind the figure, for the schedule's basis table. */
  inputs?: Record<string, unknown>;
  /** The other half of the live balance, when the source figure has one. */
  riskLabel?: string;
  riskZar?: number;
}

/**
 * Where the evidence for a lock comes from: the finished turn that showed the card, or
 * the live panel inputs, which the server re-derives from the same rate tables.
 */
export type LockEvidence =
  | { kind: "turn"; turnId: string }
  | {
      kind: "live";
      category: QuoteCategory;
      /** Which credit engine the inputs belong to; absent means personal loan. */
      liveKind?: "personal-loan" | "credit-card" | "credit-card-limit" | "home-loan";
      inputs: Record<string, unknown>;
      turnId?: string | null;
    };

interface QuoteContextValue {
  /**
   * Proposes the quote to the server and opens the lock sheet on approval.
   * Resolves true only when the sheet opened, so callers can keep their own
   * surface (detail sheet, shelf) up — with its pending state visible — until
   * the round trip settles instead of closing on a hopeful tap.
   */
  openQuote: (quote: LockedQuote, evidence?: LockEvidence) => Promise<boolean> | boolean | void;
  /** productId of the quote currently being proposed, or null when idle. */
  openingProductId: string | null;
  /**
   * Why the last propose was refused, so the sheet that launched it can show
   * the failure beside its retry control instead of behind its own scrim
   * (the dock copy stays for sheet-less surfaces).
   */
  lockError: string | null;
  clearLockError: () => void;
  /** Quotes kept on the compare shelf for this chat. */
  saved: readonly SavedQuote[];
  /** Keep this server-approved quote for side-by-side comparison. */
  saveQuote: (quote: LockedQuote) => void;
  unsaveQuote: (key: string) => void;
}

const QuoteContext = createContext<QuoteContextValue>({
  openQuote: () => false,
  openingProductId: null,
  lockError: null,
  clearLockError: () => {},
  saved: [],
  saveQuote: () => {},
  unsaveQuote: () => {},
});

export function QuoteProvider({
  onOpen,
  openingProductId = null,
  lockError = null,
  onClearLockError,
  saved = [],
  onSave,
  onUnsave,
  children,
}: {
  onOpen: (quote: LockedQuote, evidence?: LockEvidence) => Promise<boolean> | boolean | void;
  /** productId mid-propose, so the tapped button can show its pending state. */
  openingProductId?: string | null;
  /** Refusal message from the last propose, shown inside the launching sheet. */
  lockError?: string | null;
  onClearLockError?: () => void;
  saved?: readonly SavedQuote[];
  onSave?: (quote: LockedQuote) => void;
  onUnsave?: (key: string) => void;
  children: ReactNode;
}) {
  // Memoised: the desk re-renders on every stream delta, and a fresh value
  // object per render would re-render every consumer with it.
  const value = useMemo<QuoteContextValue>(
    () => ({
      openQuote: onOpen,
      openingProductId,
      lockError,
      clearLockError: onClearLockError ?? (() => {}),
      saved,
      saveQuote: onSave ?? (() => {}),
      unsaveQuote: onUnsave ?? (() => {}),
    }),
    [onOpen, openingProductId, lockError, onClearLockError, saved, onSave, onUnsave],
  );
  return <QuoteContext value={value}>{children}</QuoteContext>;
}

export function useQuote(): QuoteContextValue {
  return useContext(QuoteContext);
}

/**
 * Intake wiring. The desk supplies the chat id and the submit handler; each
 * assistant turn narrows the same scope to its own message id so a draft can be
 * keyed by chat and turn without writing answers into the spec state.
 */
export interface IntakeContextValue {
  chatId: string | null;
  messageId: string | null;
  /**
   * Sends the answers as the next turn. Returning false means the desk refused the send
   * (a stream is already running), so the card must stay open and unsent — returning
   * nothing (older handlers) counts as accepted.
   */
  onSubmit: (answers: IntakeAnswers) => boolean | void;
  /** The person chose not to share the requested details; false refuses the send. */
  onDecline?: () => boolean | void;
  /** Details already set in this tab, used to prefill a new intake card. */
  profile?: Profile;
  /**
   * A run is in flight somewhere on the desk, so a submit from this card will
   * be refused. The card reads it to explain the refusal instead of letting a
   * tap land silently.
   */
  busy?: boolean;
  /**
   * Values extracted from the person's own prompt for this turn ("2 adults and
   * 2 children in Gauteng"). They seed the card's controls, above all the
   * dependant counts a follow-up step needs, so a stated value is never
   * asked again.
   */
  stated?: IntakeAnswers;
  /**
   * The person's own ask for this turn, verbatim as they saw it, so an empty
   * result can refill the composer for editing instead of asking a retype.
   */
  refillText?: string;
}

const IntakeContext = createContext<IntakeContextValue>({
  chatId: null,
  messageId: null,
  onSubmit: () => {},
});

export function IntakeProvider({
  chatId,
  messageId = null,
  onSubmit,
  onDecline,
  profile,
  busy,
  stated,
  refillText,
  children,
}: {
  chatId: string | null;
  messageId?: string | null;
  onSubmit: (answers: IntakeAnswers) => boolean | void;
  onDecline?: () => boolean | void;
  profile?: Profile;
  busy?: boolean;
  stated?: IntakeAnswers;
  refillText?: string;
  children: ReactNode;
}) {
  const value = useMemo<IntakeContextValue>(
    () => ({ chatId, messageId, onSubmit, onDecline, profile, busy, stated, refillText }),
    [chatId, messageId, onSubmit, onDecline, profile, busy, stated, refillText],
  );
  return <IntakeContext value={value}>{children}</IntakeContext>;
}

export function useIntake(): IntakeContextValue {
  return useContext(IntakeContext);
}

export const ComposerSlot = createContext<HTMLElement | null>(null);
