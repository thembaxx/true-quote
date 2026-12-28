import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SavedQuote } from "@/lib/saved-quotes";
import {
  addSavedQuote,
  groupSavedQuotes,
  migrateSavedQuotesAwayFromCredentials,
  readSavedQuotes,
  removeSavedQuote,
  savedQuoteKey,
  savedQuotesStorageKey,
  updateSavedQuotes,
} from "@/lib/saved-quotes";
import type { LockedQuote } from "@/components/quote-context";
import { rateCardFor } from "@/lib/rate-history";

export interface UseSavedQuotesProps {
  /** Current quote evidence, so a saved quote can be proposed again later. */
  quoteEvidence: React.MutableRefObject<
    import("@/components/quote-context").LockEvidence | undefined
  >;
}

export interface UseSavedQuotesReturn {
  saved: SavedQuote[];
  savedGroups: ReturnType<typeof groupSavedQuotes>;
  commitSaved: (edit: (latest: SavedQuote[]) => SavedQuote[]) => void;
  /** Returns the entry just saved so the caller can show its toast. */
  saveQuote: (candidate: LockedQuote) => SavedQuote | null;
  unsaveQuote: (key: string) => void;
  keepOnlySaved: (_keep: SavedQuote, drop: SavedQuote[]) => void;
  restoreSavedQuote: (quote: SavedQuote) => void;
  clearSaved: () => void;
}

/**
 * The compare shelf: quotes the reader keeps to weigh side by side. Writes go
 * through an exclusive device lock and fall back to memory-only when storage
 * refuses access, so a failed write never silently loses a kept quote.
 */
export function useSavedQuotes({ quoteEvidence }: UseSavedQuotesProps): UseSavedQuotesReturn {
  const [saved, setSaved] = useState<SavedQuote[]>([]);
  // Keep edits in memory if device storage refuses access during this session.
  const savedRef = useRef<SavedQuote[]>([]);
  const memoryOnly = useRef(false);

  const commitSaved = useCallback((edit: (latest: SavedQuote[]) => SavedQuote[]) => {
    const commit = () => {
      let next: SavedQuote[] | null = null;
      if (!memoryOnly.current) {
        try {
          next = updateSavedQuotes(window.localStorage, edit);
        } catch {
          // Access to localStorage itself can throw.
        }
      }
      if (!next) {
        memoryOnly.current = true;
        next = edit(savedRef.current);
      }
      savedRef.current = next;
      setSaved(next);
    };
    if (navigator.locks) {
      void navigator.locks.request(savedQuotesStorageKey(), commit).catch(commit);
    } else {
      commit();
    }
  }, []);

  const saveQuote = useCallback(
    (candidate: LockedQuote): SavedQuote | null => {
      const evidence = candidate.productId.startsWith("check.") ? null : quoteEvidence.current;
      const snapshot = rateCardFor(candidate.productId)?.meta;
      const entry: SavedQuote = {
        productId: candidate.productId,
        category: candidate.category,
        provider: candidate.provider,
        name: candidate.name,
        monthlyZar: candidate.monthlyZar,
        savedAt: Date.now(),
        ...(candidate.finePrintCatch ? { finePrintCatch: candidate.finePrintCatch } : {}),
        ...(candidate.riskLabel ? { riskLabel: candidate.riskLabel } : {}),
        ...(typeof candidate.riskZar === "number" ? { riskZar: candidate.riskZar } : {}),
        ...(snapshot
          ? { rateCardVersion: snapshot.rateCardVersion, effectiveFrom: snapshot.effectiveFrom }
          : {}),
        ...(candidate.decisionId ? { decisionId: candidate.decisionId } : {}),
        ...(evidence ? { evidence } : {}),
      };
      commitSaved((latest) => addSavedQuote(latest, entry));
      return entry;
    },
    [commitSaved, quoteEvidence],
  );

  const unsaveQuote = useCallback(
    (key: string) => commitSaved((latest) => removeSavedQuote(latest, key)),
    [commitSaved],
  );

  const keepOnlySaved = useCallback(
    (_keep: SavedQuote, drop: SavedQuote[]) => {
      commitSaved((latest) =>
        drop.reduce((list, quote) => removeSavedQuote(list, savedQuoteKey(quote)), latest),
      );
    },
    [commitSaved],
  );

  const restoreSavedQuote = useCallback(
    (quote: SavedQuote) => commitSaved((latest) => addSavedQuote(latest, quote)),
    [commitSaved],
  );

  const clearSaved = useCallback(() => commitSaved(() => []), [commitSaved]);

  // Read the shelf once after mount, mirroring the server-render contract: the
  // first client render matches the server HTML, then the stored shelf arrives.
  useEffect(() => {
    // Strip any bearer decisionId credentials left at rest from an older build.
    migrateSavedQuotesAwayFromCredentials();
    const refresh = (event?: StorageEvent) => {
      if (
        memoryOnly.current ||
        (event && event.key !== null && event.key !== savedQuotesStorageKey())
      )
        return;
      try {
        savedRef.current = readSavedQuotes(window.localStorage);
        setSaved(savedRef.current);
      } catch {
        // Storage may be unavailable in private mode.
      }
    };
    refresh();
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);

  const savedGroups = useMemo(() => groupSavedQuotes(saved), [saved]);

  return {
    saved,
    savedGroups,
    commitSaved,
    saveQuote,
    unsaveQuote,
    keepOnlySaved,
    restoreSavedQuote,
    clearSaved,
  };
}
