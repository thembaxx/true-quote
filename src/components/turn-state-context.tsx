"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  isSafeTurnKey,
  REPLY_BLOCK_LIMITS,
  sanitizeTurnChoices,
  type TurnPrimitive,
} from "@/lib/reply-blocks";
import { liveDraftKey, readLiveDraft, usePersistLiveDraft } from "@/components/live/useLiveDraft";

export type { TurnPrimitive };

interface TurnStateStore {
  turnId: string;
  values: ReadonlyMap<string, TurnPrimitive>;
  set: <T extends TurnPrimitive>(key: string, next: T | ((prev: T) => T), initial: T) => void;
  resetKeys: (defaults: Record<string, TurnPrimitive>) => void;
}

const TurnStateContext = createContext<TurnStateStore | null>(null);

function isValidPrimitive(value: unknown): value is TurnPrimitive {
  if (typeof value === "number") return Number.isFinite(value);
  if (typeof value === "boolean") return true;
  if (typeof value === "string") return value.length <= 200;
  return false;
}

function mapToSnapshot(values: ReadonlyMap<string, TurnPrimitive>): Record<string, TurnPrimitive> {
  const raw: Record<string, TurnPrimitive> = {};
  for (const [key, value] of values) raw[key] = value;
  return sanitizeTurnChoices(raw);
}

/**
 * Scopes reactive control state (like GP visits, loan term, cover amount, or
 * toggles) to one assistant turn attempt. Changing `turnId` starts fresh so
 * retries never inherit stale selections from an earlier attempt.
 *
 * Optionally accepts a validated `initialState` snapshot, emits sanitized
 * `onState` snapshots, and persists choices in sessionStorage through QuoteDesk's
 * shared `usePersistLiveDraft` pipeline.
 */
export function TurnStateProvider({
  turnId,
  initialState,
  onState,
  persistDraft = false,
  children,
}: {
  turnId: string;
  initialState?: Record<string, unknown> | null;
  onState?: (choices: Record<string, TurnPrimitive>) => void;
  persistDraft?: boolean;
  children: ReactNode;
}) {
  return (
    <ScopedTurnState
      key={turnId}
      turnId={turnId}
      initialState={initialState}
      onState={onState}
      persistDraft={persistDraft}
    >
      {children}
    </ScopedTurnState>
  );
}

function ScopedTurnState({
  turnId,
  initialState,
  onState,
  persistDraft,
  children,
}: {
  turnId: string;
  initialState?: Record<string, unknown> | null;
  onState?: (choices: Record<string, TurnPrimitive>) => void;
  persistDraft: boolean;
  children: ReactNode;
}) {
  const draftKey = persistDraft ? liveDraftKey(turnId, "reply-blocks") : null;
  const [values, setValues] = useState<Map<string, TurnPrimitive>>(() => {
    const stored = draftKey ? readLiveDraft(draftKey) : null;
    const merged = sanitizeTurnChoices({
      ...(initialState && typeof initialState === "object" ? initialState : {}),
      ...(stored ?? {}),
    });
    return new Map(Object.entries(merged));
  });

  const snapshot = useMemo(() => mapToSnapshot(values), [values]);
  usePersistLiveDraft(draftKey, snapshot);

  const onStateRef = useRef(onState);
  useEffect(() => {
    onStateRef.current = onState;
  }, [onState]);

  const emitState = useCoalescedUpdate<Record<string, TurnPrimitive>>((next) => {
    onStateRef.current?.(next);
  });

  const didMountRef = useRef(false);
  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    emitState(snapshot, false);
  }, [snapshot, emitState]);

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

  const resetKeys = useCallback((defaults: Record<string, TurnPrimitive>) => {
    const safe = sanitizeTurnChoices(defaults);
    const entries = Object.entries(safe);
    if (entries.length === 0) return;
    setValues((prev) => {
      const copy = new Map(prev);
      let changed = false;
      for (const [key, value] of entries) {
        if (!copy.has(key) && copy.size >= REPLY_BLOCK_LIMITS.maxKeys) break;
        if (!Object.is(copy.get(key), value)) {
          copy.set(key, value);
          changed = true;
        }
      }
      return changed ? copy : prev;
    });
  }, []);

  const store = useMemo<TurnStateStore>(
    () => ({ turnId, values, set, resetKeys }),
    [turnId, values, set, resetKeys],
  );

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
): [
  WidenPrimitive<T>,
  (next: WidenPrimitive<T> | ((prev: WidenPrimitive<T>) => WidenPrimitive<T>)) => void,
] {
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

/** Returns a safe reset helper targeting named keys in the surrounding turn. */
export function useResetTurnKeys(): (defaults: Record<string, TurnPrimitive>) => void {
  const store = useContext(TurnStateContext);
  return useCallback(
    (defaults: Record<string, TurnPrimitive>) => {
      store?.resetKeys(defaults);
    },
    [store],
  );
}

/**
 * Coalesces rapid continuous updates to one commit per animation frame
 * while preserving discrete updates immediately. Modeled on openblocks-ui's
 * input-queue coalescing for responsive dragging on mid-range mobile devices.
 */
function useCoalescedUpdate<T>(
  commit: (value: T) => void,
): (value: T, continuous?: boolean) => void {
  const frameRef = useRef<number | null>(null);
  const pendingRef = useRef<{ value: T } | null>(null);
  const commitRef = useRef(commit);

  useEffect(() => {
    commitRef.current = commit;
  }, [commit]);

  useEffect(() => {
    return () => {
      if (frameRef.current !== null && typeof cancelAnimationFrame === "function") {
        cancelAnimationFrame(frameRef.current);
      }
      pendingRef.current = null;
    };
  }, []);

  return useCallback((value: T, continuous = false) => {
    if (!continuous || typeof requestAnimationFrame !== "function") {
      if (frameRef.current !== null && typeof cancelAnimationFrame === "function") {
        cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }
      pendingRef.current = null;
      commitRef.current(value);
      return;
    }
    pendingRef.current = { value };
    if (frameRef.current !== null) return;
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null;
      const pending = pendingRef.current;
      pendingRef.current = null;
      if (pending) commitRef.current(pending.value);
    });
  }, []);
}
