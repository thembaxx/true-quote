"use client";

import { createContext, useContext, useEffect, type ReactNode } from "react";
import { track } from "@/lib/client-events";

interface VerificationScope {
  /** Product ids whose figures failed the rate table check on this turn. */
  blocked: ReadonlySet<string>;
  /** The turn this scope belongs to, used to make blocked-lock events idempotent. */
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
  return (
    <VerificationContext value={{ blocked, turnId: turnId ?? null }}>
      {children}
    </VerificationContext>
  );
}

/** True when this product's figure did not trace to a rate table. */
export function useBlockedLock(productId: string): boolean {
  const { blocked, turnId } = useContext(VerificationContext);
  const isBlocked = blocked.has(productId);

  // A disabled button cannot fire, so the attempt is recorded when the card is
  // rendered blocked. The id is deterministic, so remounts do not inflate it.
  useEffect(() => {
    if (!isBlocked) return;
    track({
      id: `blocked:${turnId ?? "detached"}:${productId}`,
      name: "lock_blocked",
      productId,
      turnId: turnId ?? undefined,
    });
  }, [isBlocked, productId, turnId]);

  return isBlocked;
}
