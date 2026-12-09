"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";

interface VerificationScope {
  /** Product ids whose figures failed the rate table check on this turn. */
  blocked: ReadonlySet<string>;
  /** The assistant message this scope belongs to, which is the turn a lock cites. */
  turnId: string | null;
}

const VerificationContext = createContext<VerificationScope>({
  blocked: new Set<string>(),
  turnId: null,
});

export function VerifiedScope({
  blocked,
  turnId,
  children,
}: {
  blocked: ReadonlySet<string>;
  turnId?: string | null;
  children: ReactNode;
}) {
  const value = useMemo<VerificationScope>(
    () => ({ blocked, turnId: turnId ?? null }),
    [blocked, turnId],
  );
  return <VerificationContext value={value}>{children}</VerificationContext>;
}

/** True when this figure did not trace to a rate table. The server refuses the lock too. */
export function useBlockedLock(productId: string): boolean {
  const { blocked } = useContext(VerificationContext);
  return blocked.has("*") || blocked.has(productId);
}

/** The turn this card came from, cited when a quote is proposed. */
export function useTurnId(): string | null {
  return useContext(VerificationContext).turnId;
}
