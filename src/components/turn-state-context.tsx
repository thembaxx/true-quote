"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { isSafeTurnKey, REPLY_BLOCK_LIMITS } from "@/lib/reply-blocks";

/** Validated primitive values shared across interactive blocks within one assistant turn. */
export type TurnPrimitive = number | boolean | string;

interface TurnStateStore {
  turnId: string;
  values: ReadonlyMap<string, TurnPrimitive>;
  set: <T extends TurnPrimitive>(key: string, next: T | ((prev: T) => T), initial: T) => void;
}

const TurnStateContext = createContext<TurnStateStore | null>(null);

function isValidPrimitive(value: unknown): value is TurnPrimitive {
  if (typeof value === "number") return Number.isFinite(value);
  if (typeof value === "boolean") return true;
  if (typeof value === "string") return value.length <= 200;
  return false;
}

/**
 * Scopes reactive control state (like GP visits, loan term, or cover amount)
 * to one assistant turn attempt. Changing `turnId` starts fresh so retries
 * never inherit stale selections from an earlier attempt.
 */
export function TurnStateProvider({ turnId, children }: { turnId: string; children: ReactNode }) {
  return (
    <ScopedTurnState key={turnId} turnId={turnId}>
      {children}
    </ScopedTurnState>
  );
}

function ScopedTurnState({ turnId, children }: { turnId: string; children: ReactNode }) {
  const [values, setValues] = useState<Map<string, TurnPrimitive>>(() => new Map());

  const set = useCallback(
    <T extends TurnPrimitive>(key: string, next: T | ((prev: T) => T), initial: T) => {
      if (!isSafeTurnKey(key)) return;
      setValues((prev) => {
        const currentRaw = prev.get(key);
        const current = typeof currentRaw === typeof initial ? (currentRaw as T) : initial;
        const resolved = typeof next === "function" ? next(current) : next;
        if (!isValidPrimitive(resolved)) return prev;
        if (Object.is(resolved, currentRaw)) return prev;
        if (!prev.has(key) && prev.size >= REPLY_BLOCK_LIMITS.maxKeys) return prev;
        const copy = new Map(prev);
        copy.set(key, resolved);
        return copy;
      });
    },
    [],
  );

  const store = useMemo<TurnStateStore>(() => ({ turnId, values, set }), [turnId, values, set]);

  return <TurnStateContext.Provider value={store}>{children}</TurnStateContext.Provider>;
}

type WidenPrimitive<T extends TurnPrimitive> = T extends number
  ? number
  : T extends boolean
    ? boolean
    : T extends string
      ? string
      : T;

/**
 * Shared reactive value scoped to the surrounding assistant turn.
 * Works safely outside a provider by falling back to local component state.
 */
export function useTurnValue<T extends TurnPrimitive>(
  key: string,
  initial: T,
): [WidenPrimitive<T>, (next: WidenPrimitive<T> | ((prev: WidenPrimitive<T>) => WidenPrimitive<T>)) => void] {
  const store = useContext(TurnStateContext);
  const [local, setLocal] = useState<WidenPrimitive<T>>(initial as WidenPrimitive<T>);

  const setShared = useCallback(
    (next: WidenPrimitive<T> | ((prev: WidenPrimitive<T>) => WidenPrimitive<T>)) => {
      if (!store) return;
      store.set(key, next, initial as WidenPrimitive<T>);
    },
    [store, key, initial],
  );

  const setSafeLocal = useCallback(
    (next: WidenPrimitive<T> | ((prev: WidenPrimitive<T>) => WidenPrimitive<T>)) => {
      setLocal((prev) => {
        const resolved = typeof next === "function" ? next(prev) : next;
        return isValidPrimitive(resolved) ? (resolved as WidenPrimitive<T>) : prev;
      });
    },
    [],
  );

  if (!store || !isSafeTurnKey(key)) {
    return [local, setSafeLocal];
  }

  const stored = store.values.get(key);
  const current = (typeof stored === typeof initial ? stored : initial) as WidenPrimitive<T>;
  return [current, setShared];
}
