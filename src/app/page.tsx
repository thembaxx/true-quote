"use client";
import "./quotes.css";
import { signal } from "@/lib/quality";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { ArrowDown, Check, WarningCircle, X } from "@phosphor-icons/react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import dynamic from "next/dynamic";
import { specHasIntake } from "@/lib/reply-text";
import { voiceNote, forTextChat, settledMessages } from "@/lib/voice-thread";
import type { LiveSnapshot } from "@/components/LiveVoice";
const VoiceReply = dynamic(() => import("@/components/VoiceReply"));
const LiveInlineTurns = dynamic(() =>
  import("@/components/LiveVoice").then((module) => module.LiveInlineTurns),
);

// The reply surface (card registry, live panels, receipt) is only needed
// once a first answer streams in, seconds after load. Loading it lazily
// keeps ~a third of the entry chunk out of first paint on low-end phones;
// submitIntent/submitDetails preload it while the run is in flight.
import { focusOf, presentation } from "@/lib/presentation";
import type { ReplyTarget } from "@/lib/refine-event";
const ComparisonCanvas = dynamic(() => import("@/components/ComparisonCanvas"), {
  loading: () => <p role="status">Opening comparison canvas…</p>,
});
const FocusedAnswer = dynamic(() =>
  import("@/components/FocusedAnswer").then((m) => m.FocusedAnswer),
);
const AssistantReply = dynamic(
  () => import("@/components/AssistantReply").then((m) => m.AssistantReply),
  { ssr: false, loading: () => <ReplyByline activity="Loading reply" /> },
);
const CompareSavedSheet = dynamic(() =>
  import("@/components/CompareSavedSheet").then((m) => m.CompareSavedSheet),
);
import { BrandMark, Wordmark } from "@/components/brand";
import { ReplyByline } from "@/components/ReplyByline";
import { DeskHeader } from "@/components/DeskHeader";
import { captureWelcome, enterFirstTurn } from "@/components/motion/first-turn";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { useReading } from "@/components/ReadingPreferences";
import { QuoteDrop } from "@/components/QuoteDrop";
const ComparisonLibrary = dynamic(() =>
  import("@/components/ComparisonLibrary").then((m) => m.ComparisonLibrary),
);
import {
  activateDesk,
  DESK_CHANGED,
  rememberPosition,
  restorePosition,
  switchBranch,
  keepTree,
  BRANCHES,
  readBranches,
  rememberProfile,
} from "@/lib/branches";
import { ReplyRecovery } from "@/components/ReplyRecovery";
import { AskSelection } from "@/components/AskSelection";
import { COMPOSER_DRAFT_KEY, IntentBar } from "@/components/IntentBar";
import { changedSources, rateCardFor } from "@/lib/rate-history";
const LockQuoteSheet = dynamic(() =>
  import("@/components/LockQuoteSheet").then((m) => m.LockQuoteSheet),
);
import { VoiceSession } from "@/components/Voice";
import { DeskBusyScope } from "@/components/streaming-context";
const OnboardingFlow = dynamic(() =>
  import("@/components/OnboardingFlow").then((m) => m.OnboardingFlow),
);
import {
  ActiveIntake,
  IntakeProvider,
  QuoteProvider,
  type LockEvidence,
  type LockedQuote,
} from "@/components/quote-context";
import {
  composeDetailsMessage,
  FIELDS,
  isCounterfactualText,
  mergeStatedDetails,
  statedIntakeAnswers,
  statedToIntakeAnswers,
  userFacingText,
  withStated,
  type FieldId,
  type IntakeAnswers,
} from "@/lib/intake";
import { WhatIfSheet, dispatchOpenWhatIf, hasTunableInput } from "@/components/live/LiveTuner";
import {
  DEFAULT_PROFILE,
  PROFILE_SESSION_KEY,
  composeIntent,
  readStoredProfile,
  writeStoredProfile,
  type Profile,
} from "@/lib/profile";
import { readLastAsk, writeLastAsk } from "@/lib/last-ask";
import { inferCategory, writeLastIntent } from "@/lib/last-intent";
import {
  calibrationToSearchParams,
  ONBOARDING_DRAFT_KEY,
  onboardingPrompt,
  parseOnboardingParams,
  readStoredOnboarding,
  recordOnboardingMetric,
  writeStoredOnboarding,
  type OnboardingCalibration,
  type OnboardingMetricEvent,
} from "@/lib/onboarding";
import { formatZar } from "@/lib/engine/money";
import { friendlyError } from "@/lib/errors";
import { keepMoneyTogether } from "@/lib/keep-money";
import { press, spring } from "@/lib/motion";
import {
  addSavedQuote,
  groupSavedQuotes,
  readSavedQuotes,
  removeSavedQuote,
  savedQuoteKey,
  savedQuotesStorageKey,
  updateSavedQuotes,
  type SavedQuote,
} from "@/lib/saved-quotes";
import {
  clearAllSavedChecks,
  emptySavedChecksState,
  markSavedCheckInvoked,
  readSavedChecksState,
  removeSavedCheck,
  writeSavedChecksState,
  type SavedChecksState,
} from "@/lib/saved-checks";
import { ProviderTile } from "@/components/ui/ProviderMark";
import {
  dispatchFillIntent,
  dispatchRefineQuery,
  REFINE_QUERY_EVENT,
  type RefineQueryDetail,
} from "@/lib/refine-event";
import { BET_WHATSAPP } from "@/lib/bets";
import { resolveAnswerSpec } from "@/lib/answer-evidence";
import { readTurnSummary } from "@/lib/turn-summary";
import { specIsCheckable, verifySpec } from "@/lib/verify/grounding";

const CHAT_KEY = "truequote.chat";
const PENDING_PROMPT_KEY = "truequote.pending";
const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;

/** Captured before the entry query is stripped, then consumed by the first-send effect. */
let entryPrompt: string | null = null;

/**
 * The minted id, cached in memory: useSyncExternalStore requires a stable snapshot, and
 * where sessionStorage refuses writes (private mode) re-deriving would mint a fresh id on
 * every render — recreating the chat hook forever. A new-comparison redirect reloads the
 * page, so this cache never outlives the chat it names.
 */
let cachedChatId: string | null = null;
// A new conversation cannot have a journal yet. A late empty reconnect
// would mark a reply ready while its first request was still streaming.
let unsubmittedChatId: string | null = null;

/** Stands in for the id for the one render before the browser has one. */
const CHAT_PLACEHOLDER = "pending";

type BuildSpecFn = typeof import("@json-render/react").buildSpecFromParts;
let buildSpecPromise: Promise<BuildSpecFn> | null = null;

/**
 * The spec builder (@json-render/react) is only needed once a turn has
 * finished — for the shared verification below and the intake gate — so it
 * loads on demand instead of sitting in the entry bundle (~280KB decoded).
 * AssistantReply preloads the same chunk on send, so by the time a turn
 * finishes this is already warm.
 */
function loadBuildSpec(): Promise<BuildSpecFn> {
  if (!buildSpecPromise) {
    buildSpecPromise = import("@json-render/react")
      .then((m) => m.buildSpecFromParts)
      .catch((error) => {
        buildSpecPromise = null;
        throw error;
      });
  }
  return buildSpecPromise;
}

/**
 * One tab holds one chat, so a reload can reconnect to the run it was watching. The id
 * travels in the request body and the resume query string, so it stays a safe token, and
 * it is only ever minted in the browser. During the prerender the page has no chat yet.
 */
function ensureChatId(): string {
  // A prompt from the entry link always starts a clean comparison, even if this tab
  // still has yesterday's chat. The query is removed immediately so a refresh cannot
  // silently submit the same question twice.
  let prompt: string | null = null;
  try {
    prompt = new URLSearchParams(window.location.search).get("q")?.trim() || null;
  } catch {
    prompt = null;
  }

  if (prompt) {
    entryPrompt = prompt.slice(0, 600);
    try {
      window.sessionStorage.setItem(PENDING_PROMPT_KEY, entryPrompt);
    } catch {
      // The module variable still carries the prompt for this page view.
    }
    const id = crypto.randomUUID().replace(/-/g, "");
    cachedChatId = id;
    unsubmittedChatId = id;
    try {
      window.sessionStorage.setItem(CHAT_KEY, id);
    } catch {
      // Nothing to do: the id in memory is enough for this tab.
    }
    window.history.replaceState(null, "", "/");
    return id;
  }

  if (cachedChatId) return cachedChatId;

  try {
    const saved = window.sessionStorage.getItem(CHAT_KEY);
    if (saved && SAFE_ID.test(saved)) {
      cachedChatId = saved;
      return saved;
    }
  } catch {
    // Private mode can refuse storage; the run below still works for this page view.
  }

  const id = crypto.randomUUID().replace(/-/g, "");
  cachedChatId = id;
  unsubmittedChatId = id;
  try {
    window.sessionStorage.setItem(CHAT_KEY, id);
  } catch {
    // Nothing to do: the id in memory is enough for this tab.
  }
  return id;
}

function messagesKey(chatId: string): string {
  return `truequote.messages.${chatId}`;
}

function readMessages(chatId: string): UIMessage[] | null {
  let raw;
  try {
    raw = sessionStorage.getItem(messagesKey(chatId));
  } catch {
    return [];
  }
  if (!raw) return [];
  try {
    const data = JSON.parse(raw);
    if (
      Array.isArray(data) &&
      data.every(
        (m) =>
          typeof m?.id === "string" &&
          ["user", "assistant"].includes(m.role) &&
          Array.isArray(m.parts) &&
          m.parts.every((p: { type: string }) => typeof p?.type === "string"),
      )
    )
      return data;
  } catch {
    /* A damaged transcript stays in storage until the user starts fresh. */
  }
  return null;
}

function saveMessages(chatId: string, messages: UIMessage[]): boolean {
  try {
    window.sessionStorage.setItem(messagesKey(chatId), JSON.stringify(messages));
    return true;
  } catch {
    return false;
  }
}

class DeskTransport extends DefaultChatTransport<UIMessage> {
  override reconnectToStream(
    options: Parameters<DefaultChatTransport<UIMessage>["reconnectToStream"]>[0],
  ) {
    if (options.chatId === CHAT_PLACEHOLDER || options.chatId === unsubmittedChatId)
      return Promise.resolve(null);
    return super.reconnectToStream(options);
  }
}
const transport = new DeskTransport({
  api: "/api/generate-ui",
  prepareSendMessagesRequest: ({ id, messages }) => {
    if (id === unsubmittedChatId) unsubmittedChatId = null;
    return { body: { id, messages: messages.filter((m) => !focusOf(m)).map(forTextChat) } };
  },
  prepareReconnectToStreamRequest: ({ id }) => ({
    api: `/api/generate-ui/resume?id=${encodeURIComponent(id)}`,
  }),
});

const NO_SUBSCRIBE = () => () => {};

/** Layout-effect measurement without the SSR warning. */
const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** The profile fields an intake answer (or a stated value) is stored under. */
function profileWithAnswers(current: Profile, answers: IntakeAnswers): Profile {
  const next: Profile = { ...current };
  for (const [rawId, value] of Object.entries(answers)) {
    const id = rawId as FieldId;
    const key = FIELDS[id]?.profileKey;
    if (!key || value === undefined || value === null || value === "") continue;
    (next as unknown as Record<string, unknown>)[key] = value;
  }
  return next;
}

export default function QuoteDesk() {
  const [epoch, restart] = useState(0);
  useEffect(() => {
    function refresh() {
      cachedChatId = null;
      restart((n) => n + 1);
    }
    window.addEventListener(DESK_CHANGED, refresh);
    return () => window.removeEventListener(DESK_CHANGED, refresh);
  }, []);
  return (
    <QuoteDrop key={epoch}>
      <DeskSession switched={epoch > 0} />
    </QuoteDrop>
  );
}
function DeskScope({
  busy,
  latest,
  children,
}: {
  busy: boolean;
  latest?: string;
  children: React.ReactNode;
}) {
  return (
    <DeskBusyScope busy={busy}>
      <VoiceSession latest={latest}>{children}</VoiceSession>
    </DeskBusyScope>
  );
}
function DeskSession({ switched }: { switched: boolean }) {
  // The chat id lives in the tab, so it is read as an external store rather than minted in
  // render: the server snapshot is empty, the first client render matches it, and the real
  // id arrives as a store change.
  const chatId = useSyncExternalStore(NO_SUBSCRIBE, ensureChatId, () => null);

  // The returning-visit column reserve (globals.css, html[data-resume])
  // has done its job once the id mints: drop it now that the conversation
  // mainClass carries the same box, so a later in-tab reset to the
  // welcome layout is not narrowed by the reserve.
  useEffect(() => {
    if (chatId) delete document.documentElement.dataset.resume;
  }, [chatId]);

  // The transcript lives in this tab. Reading it as the initial messages of the real chat
  // keeps the server HTML and the first client render identical; the run resumes from the
  // journal, and this only has to restore the turns that already finished.
  const inherited = useMemo(
    () => (chatId ? readBranches(chatId).find((b) => b.id === chatId)?.origins : undefined),
    [chatId],
  );
  const restored = useMemo(() => (chatId ? readMessages(chatId) : []), [chatId]);
  useEffect(() => {
    if (chatId && restored === null) signal("restore-failed");
  }, [chatId, restored]);
  const initialMessages = useMemo(() => restored ?? [], [restored]);
  const [notice, setNotice] = useState("");
  const [above, setAbove] = useState(false);
  const [renames, renamed] = useState(0);
  useEffect(() => {
    const update = () => renamed((n) => n + 1);
    window.addEventListener("truequote:rename", update);
    return () => window.removeEventListener("truequote:rename", update);
  }, []);
  const branches = useMemo(() => {
    void renames;
    return chatId ? readBranches(chatId) : [];
  }, [chatId, renames]);
  useEffect(() => {
    if (!chatId || !restored?.length) return;
    let cancelled = false;
    const cancel = () => {
      cancelled = true;
    };

    const events = ["wheel", "touchstart", "keydown", "pointerdown"];
    for (const type of events) window.addEventListener(type, cancel, { passive: true });

    if (switched) document.getElementById("main")?.focus({ preventScroll: true });
    const resize = new ResizeObserver(() => {
      if (initialMessages.length && !cancelled) restorePosition(chatId);
    });
    const main = document.getElementById("main");
    if (main) resize.observe(main);
    return () => {
      resize.disconnect();

      for (const type of events) window.removeEventListener(type, cancel);
    };
  }, [chatId, initialMessages, switched, restored]);
  const { messages, setMessages, sendMessage, status, error, clearError, regenerate, stop } =
    useChat({
      id: chatId ?? CHAT_PLACEHOLDER,
      messages: initialMessages,
      transport,
      resume: true,
      // Coalesce rapid token bursts before rendering the comparison tree.
      throttle: 40,
    });
  const [quote, setQuote] = useState<LockedQuote | null>(null);
  // The product whose propose round trip is in flight, so the tapped Shortlist
  // button can show its pending state instead of the sheet simply vanishing.
  const [openingProductId, setOpeningProductId] = useState<string | null>(null);
  const [lockOpen, setLockOpen] = useState(false);
  const [lockSession, setLockSession] = useState(0);
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [profileReady, setProfileReady] = useState(false);
  // The opening setup: shown until it is finished or skipped once on this
  // device, then only when replayed from Settings or when a link carries a
  // calibration in its URL (params win over the stored copy).
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [onboardingMode, setOnboardingMode] = useState<"first" | "replay">("first");
  const [onboardingInitial, setOnboardingInitial] = useState<OnboardingCalibration | null>(null);
  const [onboardingNonce, setOnboardingNonce] = useState(0);
  const [retrying, setRetrying] = useState(false);
  const [lockError, setLockError] = useState<string | null>(null);
  const [haltedIds, setHaltedIds] = useState<ReadonlySet<string>>(() => new Set());
  // The person pressed Stop. Recorded even when the turn had not streamed
  // its first part yet, when no assistant placeholder exists to mark in
  // haltedIds and the halted note alone would leave a bare user bubble.
  const [stoppedTurn, setStoppedTurn] = useState(false);
  const [whatIfOpen, setWhatIfOpen] = useState(false);
  const [online, setOnline] = useState(true);
  const [saved, setSaved] = useState<SavedQuote[]>([]);
  // The last submitted ask, remembered on this device for the entry fast
  // path (see lib/last-ask): filled into the composer, never auto-sent.
  const [lastAsk, setLastAsk] = useState<string | null>(null);
  // Saved checks: device-only repeat counts and kept intents, read once after
  // mount like the shelf. Counts are category and slots, never prompt text.
  const [savedChecksState, setSavedChecksState] = useState<SavedChecksState>(emptySavedChecksState);
  const savedChecksRef = useRef<SavedChecksState>(emptySavedChecksState());
  // Child effects run before this page's load effect, so recording stays gated
  // until the stored state is in the ref: an early record would overwrite the
  // device list with an empty one before it was ever read.
  const [savedChecksReady, setSavedChecksReady] = useState(false);
  const { lite, large, contrast } = useReading();
  const [canvas, openCanvas] = useState<string | null>(null);
  useEffect(() => {
    const show = (e: Event) => openCanvas((e as CustomEvent<string>).detail);
    window.addEventListener("truequote:canvas", show);
    return () => window.removeEventListener("truequote:canvas", show);
  }, []);
  const [compareOpen, setCompareOpen] = useState(false);
  // Transient confirmation for a keep, with Undo (plans/016 item 3). Chrome
  // only: it restates the provider the reader just kept, never a figure.
  // Keeping happens inside the lock sheet, which sits above the dock, so
  // the toast waits for the sheet to close and its timer starts then.
  const [saveToast, setSaveToast] = useState<{
    key: string;
    provider: string;
    name: string;
  } | null>(null);
  const saveToastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (saveToastTimer.current) clearTimeout(saveToastTimer.current);
    },
    [],
  );
  useEffect(() => {
    if (lockOpen || !saveToast) return;
    saveToastTimer.current = setTimeout(() => setSaveToast(null), 4200);
    return () => {
      if (saveToastTimer.current) clearTimeout(saveToastTimer.current);
    };
  }, [lockOpen, saveToast]);
  // Keep edits in memory if device storage refuses access during this session.
  const savedRef = useRef<SavedQuote[]>([]);
  const memoryOnly = useRef(false);
  // The evidence behind the quote that is open right now, kept so a saved quote can
  // be proposed again later against the same turn or the same live inputs.
  const quoteEvidence = useRef<LockEvidence | undefined>(undefined);
  const shouldScroll = useRef(false);
  // Measured height of the sticky dock, so the main column's bottom padding
  // tracks the real dock (verdict, toasts, lock error, safe-area) instead of
  // the fixed pb-40/pb-48 guess that drifted whenever dock chrome appeared.
  const dockRef = useRef<HTMLDivElement>(null);
  const [dockHeight, setDockHeight] = useState(0);

  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator)
      void navigator.serviceWorker
        .register("/desk-offline.js", { updateViaCache: "none" })
        .catch(() => {});
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  // Read the current value even for delayed events from another tab.
  useEffect(() => {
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

  // The last-ask fast path reads the same device-wide store once after
  // mount, for the same server-render reason as the shelf above.
  useEffect(() => {
    try {
      // oxlint-disable-next-line react/set-state-in-effect -- reading external storage, not deriving state
      setLastAsk(readLastAsk(window.localStorage));
    } catch {
      setLastAsk(null);
    }
  }, []);

  // Saved-check counts and keeps are device-wide too, read once after mount.
  // An empty start until then is deliberate: the server render has no storage
  // and must not guess at a habit the reader may not have.
  useEffect(() => {
    let loaded: SavedChecksState = emptySavedChecksState();
    try {
      loaded = readSavedChecksState(window.localStorage);
    } catch {
      loaded = emptySavedChecksState();
    }
    savedChecksRef.current = loaded;
    // oxlint-disable-next-line react/set-state-in-effect -- reading external storage, not deriving state
    setSavedChecksState(loaded);
    setSavedChecksReady(true);
  }, []);

  // The profile lives in this tab's session storage alongside the transcript
  // and intake draft, so a reload keeps the household details already given
  // instead of silently repricing the next turn without them. Closing the tab
  // still clears it, as the Settings copy promises.
  useEffect(() => {
    try {
      const stored = readStoredProfile(window.sessionStorage);
      // oxlint-disable-next-line react/set-state-in-effect -- reading external storage, not deriving state
      if (stored) setProfile(stored);
    } catch {
      // A refused store only costs the restored profile, not this page.
    }
    setProfileReady(true);
  }, []);

  useEffect(() => {
    if (!profileReady) return;
    try {
      writeStoredProfile(window.sessionStorage, profile);
    } catch {
      // A refused store only costs the restored profile after a reload.
    }
  }, [profile, profileReady]);

  // Decide once, as soon as the tab's chat id resolves, whether the opening
  // setup is up: a calibration in the URL always opens it pre-filled;
  // otherwise it opens until the person finishes or skips it once here.
  const onboardingDecided = useRef(false);
  useEffect(() => {
    if (!chatId || onboardingDecided.current) return;
    onboardingDecided.current = true;
    try {
      const fromParams = parseOnboardingParams(window.location.search);
      const stored = readStoredOnboarding(window.localStorage);
      /* oxlint-disable react/set-state-in-effect -- reading URL and device storage, not deriving state */
      if (fromParams) {
        // A link's calibration wins over any interrupted-setup draft.
        try {
          window.sessionStorage.removeItem(ONBOARDING_DRAFT_KEY);
        } catch {
          // A refused store only costs the stale draft this visit.
        }
        setOnboardingInitial(fromParams);
        setOnboardingMode("replay");
        setOnboardingOpen(true);
      } else if (stored?.calibration) {
        // First visit lands on the hero, not in the setup dialog: the
        // value (composer + examples) shows before any calibration is
        // asked for. The setup stays one tap away ("Set defaults first"
        // on the entry screen, or Replay in Settings) and completing it
        // is still an explicit dispatch. A stored calibration only
        // pre-fills that opt-in flow; it never opens it uninvited.
        setOnboardingInitial(stored.calibration);
      }
      /* oxlint-enable react/set-state-in-effect */
    } catch {
      // A refused store only costs the setup this visit; the prompt still works.
    }
  }, [chatId, initialMessages.length]);

  // Local funnel counters only: counts, never answers, never leaves the device.
  const recordMetric = useCallback((event: OnboardingMetricEvent) => {
    try {
      recordOnboardingMetric(window.localStorage, event);
    } catch {
      // A refused store only costs the counter for this visit.
    }
  }, []);

  const completeOnboarding = useCallback(
    (calibration: OnboardingCalibration) => {
      recordMetric("completed");
      try {
        writeStoredOnboarding(window.localStorage, { done: true, calibration });
      } catch {
        // The mirror in memory still carries the setup for this page view.
      }
      try {
        window.history.replaceState(
          null,
          "",
          `/?${calibrationToSearchParams(calibration).toString()}`,
        );
      } catch {
        // A refused history write only costs the shareable snapshot.
      }
      setOnboardingInitial(calibration);
      setOnboardingOpen(false);
      if (calibration.category === "medical") {
        setProfile((current) => ({
          ...current,
          adults: calibration.adults,
          children: calibration.children,
        }));
      }
      // Finishing the setup is an explicit "show me quotes": run it straight
      // away, the first-value moment. While a stream is running the refine
      // channel would drop it, so fall back to filling the composer instead.
      // (Entry chips and links stay fill-only: nobody tapped a commit there.)
      const prompt = onboardingPrompt(calibration);
      if (status === "streaming" || status === "submitted") {
        dispatchFillIntent(prompt);
        // The dialog makes the background inert until it unmounts, so the focus
        // lands on the composer after the close renders.
        window.requestAnimationFrame(() => document.getElementById("intent")?.focus());
      } else {
        dispatchRefineQuery(prompt);
      }
    },
    [recordMetric, status],
  );

  const dismissOnboarding = useCallback(() => {
    recordMetric("skipped");
    setOnboardingOpen(false);
    if (onboardingMode === "first") {
      // Skipping once marks the setup done on this device. Any calibration
      // already kept rides along untouched; a mid-replay abort writes nothing.
      try {
        const stored = readStoredOnboarding(window.localStorage);
        writeStoredOnboarding(window.localStorage, {
          done: true,
          calibration: stored?.calibration ?? onboardingInitial,
        });
      } catch {
        // Nothing else to mark.
      }
    }
    window.requestAnimationFrame(() => document.getElementById("intent")?.focus());
  }, [onboardingInitial, onboardingMode, recordMetric]);

  const replayOnboarding = useCallback(() => {
    let initial = onboardingInitial;
    try {
      initial =
        parseOnboardingParams(window.location.search) ??
        readStoredOnboarding(window.localStorage)?.calibration ??
        initial;
    } catch {
      // The in-memory copy is enough for this page view.
    }
    setOnboardingInitial(initial);
    setOnboardingMode("replay");
    setOnboardingNonce((nonce) => nonce + 1);
    setOnboardingOpen(true);
  }, [onboardingInitial]);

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

  // A half-streamed reply must never be saved as though it were the whole answer, so the
  // transcript is only written between turns, and a stopped reply is left out entirely.
  useEffect(() => {
    if (!chatId || restored === null || status === "streaming" || status === "error") return;
    const wrote = saveMessages(chatId, settledMessages(messages, haltedIds));
    if (!wrote && messages.length) {
      signal("save-failed");
      const frame = requestAnimationFrame(() =>
        setNotice("Tab storage is unavailable. Keep this page open to retain your work."),
      );
      return () => cancelAnimationFrame(frame);
    }
  }, [chatId, messages, status, haltedIds, restored]);

  const busy = status === "submitted" || status === "streaming";
  const connectionLost =
    !online || (error instanceof Error && /fetch|network|connection|offline/i.test(error.message));

  const latestAssistant = useMemo(
    () => [...messages].reverse().find((message) => message.role === "assistant") ?? null,
    [messages],
  );

  useEffect(() => {
    if (
      chatId &&
      profileReady &&
      status === "ready" &&
      latestAssistant &&
      !haltedIds.has(latestAssistant.id)
    ) {
      rememberProfile(chatId, latestAssistant.id);
      keepTree();
    }
  }, [chatId, profileReady, status, latestAssistant, haltedIds]);

  // One verification of the latest turn, shared by the annual view and the
  // what-if gate below instead of re-derived per consumer. The finished
  // turn's spec + verification are built async once the turn is ready (see
  // loadBuildSpec), on the resolved spec the cards actually
  // rendered (AssistantReply's finished-turn path), not the model's raw
  // spec: the raw stream can fail the check on figures the deterministic
  // resolution replaces (the seeded medical turn's raw compare table
  // versus its resolved deck), which silently dropped the pinned verdict
  // from the dock and disabled every lock in the phone what-if sheet while
  // the cards themselves read Matched.
  const previousPriced = useMemo(
    () =>
      messages
        .filter(
          (m) =>
            m.role === "assistant" &&
            !focusOf(m) &&
            !haltedIds.has(m.id) &&
            m.id !== latestAssistant?.id &&
            readTurnSummary(m),
        )
        .at(-1),
    [messages, latestAssistant, haltedIds],
  );
  const [builtTurn, setBuiltTurn] = useState<{
    previous: ReturnType<typeof readTurnSummary>;
    assistantId: string;
    spec: ReturnType<BuildSpecFn>;
    report: ReturnType<typeof verifySpec> | null;
  } | null>(null);

  // Warm the lazy reply chunk on idle after mount: a session that never
  // sends has wasted only idle bandwidth, and one that does send (nearly
  // all of them) finds the cards ready instead of downloading them into
  // the first result — on slow devices that wait was visible, and in CI
  // it pushed the onboarding-completion flow past its test timeout.
  useEffect(() => {
    const preload = () => {
      void import("@/components/AssistantReply");
      void loadBuildSpec();
    };
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(preload, { timeout: 4000 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = setTimeout(preload, 1500);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (status !== "ready" || !latestAssistant) return;
    let cancelled = false;
    const assistant = latestAssistant;
    void loadBuildSpec()
      .then((buildSpec) => {
        if (cancelled) return;
        const spec = resolveAnswerSpec(buildSpec(assistant.parts), assistant.parts);
        const report = spec && specIsCheckable(spec) ? verifySpec(spec, assistant.parts) : null;
        let previous = null;
        if (report?.ok && previousPriced) {
          const prior = resolveAnswerSpec(buildSpec(previousPriced.parts), previousPriced.parts);
          if (prior && specIsCheckable(prior)) {
            const validated = verifySpec(prior, previousPriced.parts);
            if (
              validated.ok &&
              validated.figures > 0 &&
              !validated.warnings.some((w) => w.code === "untraced_prose")
            )
              previous = readTurnSummary(previousPriced);
          }
        }
        if (
          report?.ok &&
          report.figures > 0 &&
          !report.warnings.some((w) => w.code === "untraced_prose")
        )
          signal("first-verified");
        setBuiltTurn({ assistantId: assistant.id, spec, report, previous });
      })
      .catch(() => {
        // Chunk failed to load: leave the turn unverified (no pinned
        // verdict, locks stay gated) rather than crashing the desk.
      });
    return () => {
      cancelled = true;
    };
  }, [latestAssistant, status, previousPriced]);

  const latestReport =
    status === "ready" &&
    builtTurn &&
    latestAssistant &&
    builtTurn.assistantId === latestAssistant.id
      ? builtTurn.report
      : null;
  const latestSpec =
    builtTurn && latestAssistant && builtTurn.assistantId === latestAssistant.id
      ? builtTurn.spec
      : null;

  // The annual view is chrome, not model output, so it is derived from the latest turn's
  // tool results and only shown once that turn's cards pass the same check as the cards.
  // A failed or half-streamed turn keeps the previous schedule off screen.
  const annualSummary = useMemo(() => {
    if (!latestAssistant || !latestReport?.ok || latestReport.figures === 0) return null;
    if (changedSources(latestAssistant.parts).length) return null;
    return readTurnSummary(latestAssistant);
  }, [latestAssistant, latestReport]);

  // A latest turn waiting on its intake card is already telling the person
  // what to do next, so the run-level error card and the halted note stay
  // off screen underneath it: the form remains submittable, and a retry
  // would resend the turn without the answers it collects.
  const latestAwaitingDetails = specHasIntake(latestSpec);

  const latestHalted = Boolean(latestAssistant && haltedIds.has(latestAssistant.id));

  // Stopped before the first part streamed: the last user turn has no
  // assistant content after it, so neither the halted note's turn nor a
  // regenerate control exists to recover from. That empty case gets the
  // error card (with retry) instead of the plain note.
  const lastUserIndex = messages.reduce(
    (acc, message, index) => (message.role === "user" ? index : acc),
    -1,
  );
  const stoppedEmpty =
    stoppedTurn &&
    status === "ready" &&
    !error &&
    !latestAwaitingDetails &&
    !messages
      .slice(lastUserIndex + 1)
      .some((message) => message.role === "assistant" && message.parts.length > 0);

  const liveAvailable = useMemo(() => {
    if (status !== "ready" || !latestAssistant) return false;
    return !changedSources(latestAssistant.parts).length && hasTunableInput(latestAssistant);
  }, [latestAssistant, status]);

  const whatIfVerified = useMemo(
    () => status === "ready" && Boolean(latestReport?.ok),
    [latestReport, status],
  );

  const whatIfMessage = liveAvailable ? latestAssistant : null;

  // Locking is the decision this app exists to measure: time from evidence to decision.
  // The pause is a server round trip, so a figure the rate table does not back is refused
  // here and stays refused no matter what the page sends.
  // Sequence-guarded: two taps in flight resolve in network order, not tap order, so only
  // the latest tap may open or error the sheet — a slower earlier response must never
  // overwrite the quote the person most recently chose.
  const openQuoteSeq = useRef(0);
  const openQuote = useCallback(
    async (candidate: LockedQuote, evidence?: LockEvidence): Promise<boolean> => {
      const seq = ++openQuoteSeq.current;
      setOpeningProductId(candidate.productId);
      const turnId =
        evidence?.kind === "turn"
          ? evidence.turnId
          : evidence?.kind === "live"
            ? (evidence.turnId ?? undefined)
            : undefined;

      try {
        const response = await fetch("/api/decision", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            action: "propose",
            chatId: (turnId && inherited?.[turnId]) || chatId || CHAT_PLACEHOLDER,
            turnId,
            quote: {
              productId: candidate.productId,
              category: candidate.category,
              provider: candidate.provider,
              name: candidate.name,
              monthlyZar: candidate.monthlyZar,
            },
            live:
              evidence?.kind === "live"
                ? {
                    category: evidence.category,
                    ...(evidence.liveKind ? { liveKind: evidence.liveKind } : {}),
                    inputs: evidence.inputs,
                  }
                : undefined,
          }),
        });
        if (!response.ok) {
          const errorPayload = (await response.json().catch(() => null)) as {
            error?: unknown;
          } | null;
          if (seq !== openQuoteSeq.current) return false;
          setLockError(
            typeof errorPayload?.error === "string"
              ? errorPayload.error
              : "The server did not approve this lock, so nothing was recorded.",
          );
          return false;
        }
        const payload = (await response.json().catch(() => null)) as {
          decisionId?: unknown;
          quote?: unknown;
          error?: unknown;
        } | null;

        if (seq !== openQuoteSeq.current) return false;
        if (typeof payload?.decisionId !== "string") {
          setLockError(
            typeof payload?.error === "string"
              ? payload.error
              : "The server did not approve this lock, so nothing was recorded.",
          );
          return false;
        }

        const canonical = (payload.quote ?? {}) as Partial<LockedQuote>;
        setLockError(null);
        setLockSession((value) => value + 1);
        quoteEvidence.current = evidence;
        setQuote({
          productId: candidate.productId,
          category: candidate.category,
          provider:
            typeof canonical.provider === "string" ? canonical.provider : candidate.provider,
          name: typeof canonical.name === "string" ? canonical.name : candidate.name,
          monthlyZar:
            typeof canonical.monthlyZar === "number" ? canonical.monthlyZar : candidate.monthlyZar,
          decisionId: payload.decisionId,
          finePrintCatch: candidate.finePrintCatch,
          inputs: candidate.inputs,
          riskLabel: candidate.riskLabel,
          riskZar: candidate.riskZar,
        });
        setLockOpen(true);
        return true;
      } catch {
        if (seq !== openQuoteSeq.current) return false;
        setLockError("The server could not be reached, so nothing was locked.");
        return false;
      } finally {
        // Only the latest tap owns the pending marker: a superseded request
        // settling late must not clear the newer tap's spinner.
        if (seq === openQuoteSeq.current) setOpeningProductId(null);
      }
    },
    [chatId, inherited],
  );
  const closeQuote = useCallback(() => setLockOpen(false), []);
  const clearLockError = useCallback(() => setLockError(null), []);

  // Saving keeps the snapshot the server approved, plus where it came from, so the
  // shelf can show it beside another quote and propose it again with fresh evidence.
  const saveQuote = useCallback(
    (candidate: LockedQuote) => {
      const evidence = quoteEvidence.current;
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
      setSaveToast({ key: savedQuoteKey(entry), provider: entry.provider, name: entry.name });
    },
    [commitSaved],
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

  const undoSaveToast = useCallback(() => {
    if (!saveToast) return;
    unsaveQuote(saveToast.key);
    setSaveToast(null);
    if (saveToastTimer.current) clearTimeout(saveToastTimer.current);
  }, [saveToast, unsaveQuote]);

  const restoreSavedQuote = useCallback(
    (quote: SavedQuote) => commitSaved((latest) => addSavedQuote(latest, quote)),
    [commitSaved],
  );

  const clearSaved = useCallback(() => commitSaved(() => []), [commitSaved]);

  // The ref is the current saved-check state even when a recording, a save and
  // a dismiss land in the same tick; an unchanged state writes nothing.
  const commitSavedChecks = useCallback((next: SavedChecksState) => {
    if (next === savedChecksRef.current) return;
    savedChecksRef.current = next;
    setSavedChecksState(next);
    writeSavedChecksState(window.localStorage, next);
  }, []);

  const undoSavedCheckForKey = useCallback(
    (key: string) => {
      commitSavedChecks(removeSavedCheck(savedChecksRef.current, key, Date.now()));
    },
    [commitSavedChecks],
  );

  const invokeSavedCheck = useCallback(
    (_key: string) => {
      commitSavedChecks(markSavedCheckInvoked(savedChecksRef.current));
    },
    [commitSavedChecks],
  );

  const clearSavedChecks = useCallback(() => {
    commitSavedChecks(clearAllSavedChecks());
  }, [commitSavedChecks]);

  const reopenSaved = useCallback(
    async (candidate: SavedQuote): Promise<boolean> => {
      const evidence = candidate.evidence;
      // The shelf stays up while the propose is in flight (its Reopen button
      // carries the spinner) and closes only when the lock sheet opens.
      const opened = await openQuote(
        candidate,
        evidence?.kind === "turn"
          ? { kind: "turn", turnId: evidence.turnId }
          : evidence?.kind === "live"
            ? {
                kind: "live",
                category: evidence.category,
                ...(evidence.liveKind ? { liveKind: evidence.liveKind } : {}),
                inputs: evidence.inputs,
              }
            : undefined,
      );
      if (opened) setCompareOpen(false);
      return opened;
    },
    [openQuote],
  );

  const savedGroups = useMemo(() => groupSavedQuotes(saved), [saved]);

  // What the conversation had stated by each assistant turn, latest statement
  // winning per field, so an intake card on that turn seeds from the person's
  // own words (this turn's and earlier turns') instead of asking again.
  const statedByAssistantId = useMemo(() => {
    const stated = new Map<string, IntakeAnswers>();
    const userTexts: string[] = [];
    for (const message of messages) {
      if (focusOf(message)) continue;
      if (message.role === "user") {
        userTexts.push(
          message.parts.map((part) => (part.type === "text" ? part.text : "")).join(""),
        );
      } else if (userTexts.length > 0) {
        const answers = statedToIntakeAnswers(mergeStatedDetails(userTexts));
        if (Object.keys(answers).length > 0) stated.set(message.id, answers);
      }
    }
    return stated;
  }, [messages]);

  const newComparison = useCallback(() => {
    // The kept-quote shelf is device-wide and survives this, so a person does not
    // lose quotes they saved when starting the next comparison. It has its own Clear.
    try {
      window.sessionStorage.removeItem(CHAT_KEY);
      window.sessionStorage.removeItem(PENDING_PROMPT_KEY);
      window.sessionStorage.removeItem(PROFILE_SESSION_KEY);
      window.sessionStorage.removeItem(COMPOSER_DRAFT_KEY);
      const staleDrafts: string[] = [];
      for (let index = 0; index < window.sessionStorage.length; index++) {
        const key = window.sessionStorage.key(index);
        if (
          key === "truequote.archiveWarning" ||
          key === BRANCHES ||
          key?.startsWith("truequote.branch.") ||
          key?.startsWith("truequote.outbox.") ||
          key?.startsWith("truequote.canvas.") ||
          key?.startsWith("truequote.review.") ||
          key?.startsWith("truequote.gp.") ||
          key?.startsWith("truequote.whatif.") ||
          key?.startsWith("truequote.messages.") ||
          key?.startsWith("truequote.intake.") ||
          key?.startsWith("truequote.lock.") ||
          key === ONBOARDING_DRAFT_KEY ||
          key === "truequote.desk-details"
        ) {
          staleDrafts.push(key);
        }
      }
      for (const key of staleDrafts) window.sessionStorage.removeItem(key);
    } catch {
      // A refused store still gets a clean page on the redirect below.
    }
    window.location.replace("/");
  }, []);

  // Values a prompt states ("2 adults and 2 children in Gauteng") join the
  // tab profile at send time, so later turns reuse them through the profile
  // line and intake seeding instead of asking again. The profile state
  // updates after this turn's message is composed; the server reads the
  // typed words themselves for this turn regardless.
  const absorbStatedProfile = useCallback((rawText: string) => {
    // A hypothetical ("what if we had a third child") prices this turn but
    // must not become the household later turns reuse, and neither must a
    // prompt written for someone else ("for my parents…").
    if (isCounterfactualText(rawText)) return;
    if (
      /\bfor\s+(?:my\s+)?(?:parents?|mother|father|brother|sister|friend|daughter|son)\b/i.test(
        rawText,
      )
    )
      return;
    const statedAnswers = statedIntakeAnswers(rawText);
    if (Object.keys(statedAnswers).length === 0) return;
    setProfile((current) => profileWithAnswers(current, statedAnswers));
  }, []);

  const selectedOffers = useRef(new Map<string, ReplyTarget>());
  const rememberSelectedOffer = useCallback((turnId: string, target: ReplyTarget | null) => {
    if (target) selectedOffers.current.set(turnId, target);
    else selectedOffers.current.delete(turnId);
  }, []);

  // A typed question that can be answered locally for the selected offer may
  // use that selection. Named offers, new prices and explicit references win.
  const welcomeOrigin = useRef<ReturnType<typeof captureWelcome>>(null);
  const [liveSnapshot, setLiveSnapshot] = useState<LiveSnapshot | null>(null);
  useEffect(() => {
    if (!liveSnapshot?.turns.length) return;
    requestAnimationFrame(() =>
      document.getElementById("comparison")?.scrollIntoView({ block: "end" }),
    );
  }, [liveSnapshot?.turns.length]);
  const appendVoice = useCallback(
    (turns: UIMessage[]) => {
      if (!turns.length || !chatId) return;
      if (!messages.length) welcomeOrigin.current = captureWelcome();
      shouldScroll.current = true;
      setStoppedTurn(false);
      setWhatIfOpen(false);
      if (error) clearError();
      // A pagehide can end the call before React's normal persistence effect runs.
      if (restored !== null) {
        saveMessages(chatId, [...settledMessages(messages, haltedIds), ...turns]);
      }
      setMessages((current) => [...current, ...turns]);
    },
    [chatId, messages, restored, haltedIds, error, clearError, setMessages],
  );
  const submitIntent = useCallback(
    (question: string, reply?: ReplyTarget, once = false) => {
      const source = [...messages].reverse().find((m) => m.role === "assistant" && !focusOf(m));
      const selected = !reply && source ? selectedOffers.current.get(source.id) : undefined;
      const selectedFocus = selected ? presentation(question, source?.id, selected) : null;
      const focus = selectedFocus ?? presentation(question, source?.id, reply);
      const textFor = (target?: ReplyTarget) =>
        target
          ? "Regarding " +
            target.provider +
            " " +
            target.name +
            " (" +
            target.field +
            ")\n" +
            question
          : question;
      const text = textFor(reply);
      if (
        focus &&
        source &&
        !haltedIds.has(focus.turn) &&
        !error &&
        status === "ready" &&
        !latestAwaitingDetails
      ) {
        shouldScroll.current = true;
        setWhatIfOpen(false);
        setMessages((current) => [
          ...current,
          {
            id: crypto.randomUUID(),
            role: "user",
            metadata: { focus },
            parts: [{ type: "text", text: selectedFocus ? textFor(selected) : text }],
          },
          {
            id: crypto.randomUUID(),
            role: "assistant",
            metadata: { focus },
            parts: [{ type: "text", text: "Follow-up on the original comparison." }],
          },
        ]);
        return;
      }
      if (!navigator.onLine) {
        dispatchFillIntent(text);
        return;
      }
      if (!messages.length) welcomeOrigin.current = captureWelcome();
      void import("@/components/AssistantReply");
      void loadBuildSpec();
      shouldScroll.current = true;
      setStoppedTurn(false);
      setWhatIfOpen(false);
      // Remember the ask itself (not the profile-composed text) so the
      // entry surface can offer it back verbatim on a later visit.
      try {
        if (writeLastAsk(window.localStorage, text)) setLastAsk(text.trim());
      } catch {
        // A refused store only costs the fast path, not this comparison.
      }
      try {
        writeLastIntent({
          question: text.trim(),
          category: inferCategory(text),
          savedAt: Date.now(),
        });
      } catch {
        // Personalization is optional; never block a comparison.
      }
      if (!once) absorbStatedProfile(text);
      const stated = statedIntakeAnswers(text);
      // Don't append an older value for a field the current prompt explicitly supplies.
      const context = { ...(once ? DEFAULT_PROFILE : profile) };
      for (const id of Object.keys(stated) as FieldId[]) {
        const key = FIELDS[id]?.profileKey;
        if (key) Object.assign(context, { [key]: DEFAULT_PROFILE[key] });
      }
      void sendMessage({ text: composeIntent(text, context) });
    },
    [
      absorbStatedProfile,
      profile,
      sendMessage,
      messages,
      haltedIds,
      error,
      status,
      setMessages,
      latestAwaitingDetails,
    ],
  );

  // The intake card hands its answers back here: the profile keeps what it can
  // reuse, and the assistant receives the same values as a details message.
  // Values the conversation already stated ride along underneath the answers,
  // so a card that asked only for child ages still submits the adult and
  // child counts the person said at the start.
  // An intake card from an earlier turn stays live while a later turn streams, but sending
  // into an active stream would corrupt it — so the desk refuses (false) and the card stays
  // open and unsent, exactly like the refine guard below. The card collapses only on true.
  const submitDetails = useCallback(
    (cardAnswers: IntakeAnswers): boolean => {
      void import("@/components/AssistantReply");
      void loadBuildSpec();
      if (status === "streaming" || status === "submitted") return false;
      const userTexts = messages
        .filter((message) => message.role === "user" && !focusOf(message))
        .map((message) =>
          message.parts.map((part) => (part.type === "text" ? part.text : "")).join(""),
        );
      const answers = withStated(cardAnswers, mergeStatedDetails(userTexts));
      if (answers.children === 0) delete answers.childAges;
      setProfile((current) => profileWithAnswers(current, answers));
      shouldScroll.current = true;
      setStoppedTurn(false);
      setWhatIfOpen(false);
      void sendMessage({ text: composeDetailsMessage(answers) });
      return true;
    },
    [messages, sendMessage, status],
  );

  // Declining the intake sends one plain instruction: answer without pricing,
  // and never fill the missing details with a guess.
  const declineDetails = useCallback((): boolean => {
    if (status === "streaming" || status === "submitted") return false;
    shouldScroll.current = true;
    setStoppedTurn(false);
    setWhatIfOpen(false);
    void sendMessage({
      text: "I cannot share those details. Answer generally and do not price anything.",
    });
    return true;
  }, [sendMessage, status]);

  // A generated follow-up (RefineButton or a catalog action) sends its text
  // exactly like a typed intent: same profile line, same intake guard.
  useEffect(() => {
    const onRefine = (event: Event) => {
      const text = (event as CustomEvent<RefineQueryDetail>).detail?.promptText?.trim();
      if (!text) return;
      if (status === "streaming" || status === "submitted") {
        // Busy: never drop the tap silently. Queue it in the composer (the
        // same fill-not-send contract as examples and links) so the person
        // sees it waiting and can send the moment the run settles.
        dispatchFillIntent(text);
        return;
      }
      submitIntent(text);
    };
    window.addEventListener(REFINE_QUERY_EVENT, onRefine);
    return () => window.removeEventListener(REFINE_QUERY_EVENT, onRefine);
  }, [status, submitIntent]);

  // A question arriving by link (?q=, or the entry screen's pending prompt) fills the
  // composer for the person to review and send — it never submits on their behalf. A link
  // must not be able to spend a comparison (paid model call) or put words in the person's
  // mouth just by being opened. The guard still prevents a double fill under Strict Mode.
  const autoFilled = useRef(false);
  useEffect(() => {
    if (!chatId || autoFilled.current) return;

    let prompt = entryPrompt;
    try {
      const query = new URLSearchParams(window.location.search).get("q")?.trim();
      prompt = window.sessionStorage.getItem(PENDING_PROMPT_KEY) ?? query ?? prompt;
      if (query) {
        // Remove only q: a combined link may also carry ?plan=, which the
        // WhatsApp landing effect below still needs to see (and strip).
        const url = new URL(window.location.href);
        url.searchParams.delete("q");
        window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
      }
    } catch {
      // The module variable is enough.
    }
    if (!prompt) return;

    autoFilled.current = true;
    entryPrompt = null;
    try {
      window.sessionStorage.removeItem(PENDING_PROMPT_KEY);
    } catch {
      // Nothing else to clear.
    }
    dispatchFillIntent(prompt);
  }, [chatId]);

  // A WhatsApp recipient arrives with ?plan= naming the source row. Like a
  // ?q= link it only fills the composer (slug hyphens become words) for the
  // person to edit and send: never an auto-send, and never a phone gate.
  const planFilled = useRef(false);
  useEffect(() => {
    if (!BET_WHATSAPP || !chatId || planFilled.current) return;
    let words = "";
    try {
      const url = new URL(window.location.href);
      const plan = url.searchParams.get("plan")?.trim();
      if (!plan) return;
      if (url.searchParams.has("q")) {
        // An explicit ?q= question already filled the composer above; it
        // wins. Strip the plan param so the URL ends clean, without a
        // second fill overwriting the person's question.
        url.searchParams.delete("plan");
        window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
        return;
      }
      words = plan.replace(/-/g, " ").replace(/\s+/g, " ").trim();
      url.searchParams.delete("plan");
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    } catch {
      return;
    }
    if (!words) return;
    planFilled.current = true;
    dispatchFillIntent(`Compare ${words} with alternatives for my household.`);
  }, [chatId]);

  useEffect(() => {
    if (!shouldScroll.current) return;
    const frame = requestAnimationFrame(() => {
      const turns = document.querySelectorAll<HTMLElement>("[data-user-turn]");
      const latest = turns[turns.length - 1];
      if (latest) {
        const reduced = lite || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        latest.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
      }
      shouldScroll.current = false;
    });
    return () => cancelAnimationFrame(frame);
  }, [messages, lite]);

  // Re-runs the last turn instead of asking the user to retype their intent.
  const retry = useCallback(async () => {
    setRetrying(true);
    if (latestAssistant) {
      setHaltedIds((previous) => {
        const next = new Set(previous);
        next.delete(latestAssistant.id);
        return next;
      });
    }
    setStoppedTurn(false);
    setWhatIfOpen(false);
    try {
      clearError();
      await regenerate();
    } catch {
      // A second failure comes back through `error`, so the panel simply returns.
    } finally {
      setRetrying(false);
    }
  }, [clearError, latestAssistant, regenerate]);

  const halt = useCallback(() => {
    setStoppedTurn(true);
    const latest = messages[messages.length - 1];
    if (latest?.role === "assistant") {
      setHaltedIds((previous) => {
        const next = new Set(previous);
        next.add(latest.id);
        return next;
      });
    }
    void stop();
  }, [messages, stop]);

  const openWhatIf = useCallback(() => {
    if (!whatIfMessage) return;
    if (window.matchMedia("(min-width: 768px)").matches) {
      const reduced = lite || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      dispatchOpenWhatIf(whatIfMessage.id);
      // Let the disclosure commit before calculating the scroll range.
      requestAnimationFrame(() => {
        const panel = document.getElementById("what-if-" + whatIfMessage.id + "-panel");
        panel
          ?.querySelector<HTMLButtonElement>("button[aria-expanded]")
          ?.focus({ preventScroll: true });
        panel?.scrollIntoView({ behavior: reduced ? "instant" : "smooth", block: "start" });
      });
      return;
    }
    setWhatIfOpen(true);
  }, [whatIfMessage, lite]);

  const jumpToLatest = useCallback(() => {
    const turns = document.querySelectorAll<HTMLElement>("[data-user-turn]");
    const reduced = lite || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    turns[turns.length - 1]?.scrollIntoView({
      behavior: reduced ? "auto" : "smooth",
      block: "start",
    });
  }, [lite]);

  const hasMessages = messages.length > 0;
  useLayoutEffect(() => {
    if (!hasMessages) return;
    enterFirstTurn(welcomeOrigin.current);
    welcomeOrigin.current = null;
  }, [hasMessages]);
  useEffect(() => {
    if (!chatId || !hasMessages || !restored) return;
    const save = () => {
      try {
        if (sessionStorage.getItem(CHAT_KEY) === chatId) {
          rememberPosition(chatId);
          keepTree();
        }
      } catch {
        /* Optional reading position. */
      }
    };
    window.addEventListener("pagehide", save);
    return () => window.removeEventListener("pagehide", save);
  }, [chatId, hasMessages, restored]);
  useEffect(() => {
    const last = document.querySelectorAll<HTMLElement>("[data-user-turn]");
    const node = last.item(last.length - 1);
    if (!node) return;
    const check = () =>
      setAbove(
        node.getBoundingClientRect().top >
          window.innerHeight - (dockRef.current?.offsetHeight ?? 0),
      );
    window.addEventListener("scroll", check, { passive: true });
    check();
    return () => window.removeEventListener("scroll", check);
  }, [messages.length]);
  useIsomorphicLayoutEffect(() => {
    const dock = dockRef.current;
    if (!hasMessages || !dock) {
      setDockHeight(0);
      return;
    }
    const measure = () => {
      const next = Math.round(dock.getBoundingClientRect().height);
      setDockHeight((prev) => (Math.abs(prev - next) > 1 ? next : prev));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(dock);
    return () => observer.disconnect();
  }, [hasMessages]);
  // Sticky chrome already occupies its own height in normal flow. Reserve
  // the measured clearance only for focus and scrollIntoView targets.
  useEffect(() => {
    if (!hasMessages) return;
    const root = document.documentElement;
    root.style.setProperty("--dock-clearance", dockHeight + 16 + "px");
    return () => {
      root.style.removeProperty("--dock-clearance");
    };
  }, [dockHeight, hasMessages]);

  const mainClass = hasMessages
    ? "desk-thread mx-auto flex w-full flex-1 flex-col outline-none"
    : "flex w-full flex-1 flex-col outline-none";

  return (
    <MotionConfig reducedMotion={lite ? "always" : "user"}>
      <IntakeProvider
        chatId={chatId}
        onSubmit={submitDetails}
        onDecline={declineDetails}
        profile={profile}
        busy={busy}
      >
        <QuoteProvider
          onOpen={openQuote}
          openingProductId={openingProductId}
          lockError={lockError}
          onClearLockError={clearLockError}
          saved={saved}
          onSave={saveQuote}
          onUnsave={unsaveQuote}
        >
          <DeskScope busy={busy} latest={latestAssistant?.id}>
            <a
              href="#main"
              className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-full focus:bg-ink focus:px-4 focus:text-footnote focus:font-semibold focus:text-canvas"
            >
              Skip to the comparison
            </a>

            {!busy && !canvas && messages.length > 0 && <AskSelection />}
            {canvas && chatId && (
              <ReplyRecovery key={canvas} close={() => openCanvas(null)}>
                <ComparisonCanvas
                  key={canvas}
                  turn={canvas}
                  messages={messages}
                  chatId={chatId}
                  halted={haltedIds}
                  close={() => openCanvas(null)}
                />
              </ReplyRecovery>
            )}
            <div
              data-welcome={!hasMessages || undefined}
              data-lite={lite || undefined}
              data-large={large || undefined}
              data-contrast={contrast || undefined}
              className={
                "desk-stage flex min-h-dvh flex-col bg-page text-ink" +
                (canvas ? " min-[1200px]:mr-[26rem]" : "")
              }
            >
              {/* Launch splash: covers the whole desk until the chat id
                  mints (the same commit that first paints either the
                  restored conversation or the empty state), so the
                  server-rendered empty state is never seen in place of
                  a restored conversation on a slow connection — the
                  column, header buttons and dock all change geometry
                  at that swap. CSS dismisses it if JS never arrives. */}
              {!chatId && (
                <div
                  aria-hidden
                  className="launch-mark fixed inset-0 z-[70] items-center justify-center gap-1 bg-page"
                >
                  <BrandMark className="size-14" />
                  <Wordmark className="text-large-title" />
                </div>
              )}
              <div className="flex min-h-dvh min-w-0 flex-col">
                <DeskHeader
                  onNewComparison={newComparison}
                  hasMessages={hasMessages}
                  savedCount={saved.length}
                  onCompare={() => setCompareOpen(true)}
                  profile={profile}
                  onProfileChange={setProfile}
                  onReplayOnboarding={replayOnboarding}
                  conversationTools={
                    hasMessages
                      ? {
                          chatId,
                          summary: annualSummary,
                          disabled: busy || !!error || stoppedTurn || !!openingProductId,
                          messages,
                          category: annualSummary?.category,
                        }
                      : undefined
                  }
                />
                <main id="main" tabIndex={-1} className={mainClass}>
                  {hasMessages && <h1 className="sr-only">QuoteDesk</h1>}
                  {!hasMessages && (
                    <div className="welcome-body mx-auto flex w-full flex-1 flex-col justify-center px-4 sm:px-6">
                      {restored === null && (
                        <div role="alert" className="relative mx-auto max-w-prose text-body">
                          Could not open your saved conversation. New messages here won’t be saved.
                          <button className="min-h-11 px-2 text-accent" onClick={activateDesk}>
                            Retry restore
                          </button>
                          <button className="min-h-11 px-2 text-accent" onClick={newComparison}>
                            Start fresh
                          </button>
                        </div>
                      )}
                      <EmptyState
                        ready={Boolean(chatId)}
                        lastAsk={lastAsk}
                        recent={chatId ? <ComparisonLibrary recentOnly /> : undefined}
                        composer={
                          <IntentBar
                            chatId={chatId}
                            profile={profile}
                            online={online}
                            busy={busy}
                            streaming={status === "streaming"}
                            onSubmit={submitIntent}
                            onVoiceMessages={appendVoice}
                            onLiveSnapshot={setLiveSnapshot}
                            onStop={halt}
                            dock="inline"
                            savedChecks={savedChecksReady ? savedChecksState.checks : undefined}
                            onInvokeSavedCheck={invokeSavedCheck}
                            onRemoveSavedCheck={undoSavedCheckForKey}
                            onClearSavedChecks={clearSavedChecks}
                          />
                        }
                      />
                    </div>
                  )}

                  <div className={hasMessages ? "mt-2" : ""}>
                    <div className="flex min-w-0 flex-col gap-7">
                      <section
                        id="comparison"
                        aria-label="Comparison results"
                        className="flex min-w-0 flex-col gap-6 scroll-mt-4"
                        data-working={busy || undefined}
                      >
                        {messages.map((message, index) => {
                          const isLatest = index === messages.length - 1;
                          if (message.role === "user") {
                            const text = message.parts
                              .map((part) => (part.type === "text" ? part.text : ""))
                              .join("");
                            return (
                              <motion.div
                                key={message.id}
                                id={"question-" + message.id}
                                tabIndex={-1}
                                data-user-turn
                                initial={isLatest ? { opacity: 0, y: 14, scale: 0.96 } : false}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                transition={spring.snappy}
                                className={`flex w-full origin-bottom-right scroll-mt-20 justify-end ${isLatest ? "" : "[content-visibility:auto] [contain-intrinsic-size:auto_120px]"}`}
                              >
                                <p className="max-w-[90%] wrap-anywhere whitespace-pre-line rounded-card rounded-br-xs bg-message px-4 py-3 text-pretty text-body text-ink sm:max-w-[min(78%,40rem)]">
                                  {keepMoneyTogether(userFacingText(text))}
                                </p>
                              </motion.div>
                            );
                          }
                          const focus = focusOf(message);
                          if (focus) {
                            const earlier = messages
                              .slice(0, index)
                              .filter(
                                (m) =>
                                  m.role === "assistant" && !focusOf(m) && !haltedIds.has(m.id),
                              );
                            const at = earlier.findIndex((m) => m.id === focus.turn);
                            return (
                              <div
                                key={message.id}
                                id={"answer-" + message.id}
                                data-answer=""
                                tabIndex={-1}
                              >
                                <ReplyRecovery>
                                  <FocusedAnswer
                                    id={message.id}
                                    focus={focus}
                                    source={earlier[at]}
                                    previous={earlier[at - 1]}
                                    chatId={chatId}
                                  />
                                </ReplyRecovery>
                              </div>
                            );
                          }
                          const precedingUser = messages[index - 1];
                          const refillText =
                            precedingUser?.role === "user"
                              ? userFacingText(
                                  precedingUser.parts
                                    .map((part) => (part.type === "text" ? part.text : ""))
                                    .join(""),
                                )
                              : undefined;
                          return (
                            // Opacity only: the cards inside carry the movement.
                            // A rising wrapper plus rising cards is two entrances
                            // for one arrival.
                            <motion.div
                              key={message.id}
                              id={"answer-" + message.id}
                              data-answer=""
                              tabIndex={-1}
                              initial={false}
                              animate={{ opacity: 1 }}
                              className={`min-w-0 ${isLatest ? "" : "[content-visibility:auto] [contain-intrinsic-size:auto_600px]"}`}
                            >
                              <ActiveIntake
                                value={isLatest && !busy && !error && !haltedIds.has(message.id)}
                              >
                                <ReplyRecovery
                                  pending={status === "streaming" && isLatest}
                                  question={refillText}
                                >
                                  {voiceNote(message) ? (
                                    <VoiceReply
                                      message={message}
                                      onAppend={appendVoice}
                                      busy={busy}
                                    />
                                  ) : (
                                    <AssistantReply
                                      onAnnualRequest={
                                        isLatest && !busy && !error
                                          ? (gpRequest) => {
                                              if (
                                                !navigator.onLine ||
                                                gpRequest.source !== message.id
                                              )
                                                return false;
                                              shouldScroll.current = true;
                                              setStoppedTurn(false);
                                              setWhatIfOpen(false);
                                              void sendMessage({
                                                text:
                                                  "Recalculate the full medical aid year with " +
                                                  gpRequest.visits +
                                                  " GP visits.",
                                                metadata: { gpRequest },
                                              });
                                              return true;
                                            }
                                          : undefined
                                      }
                                      onSelectedOffer={rememberSelectedOffer}
                                      message={message}
                                      isLatest={isLatest}
                                      streaming={status === "streaming" && isLatest}
                                      working={isLatest && status !== "ready"}
                                      profile={profile}
                                      stated={statedByAssistantId.get(message.id)}
                                      refillText={refillText}
                                      halted={haltedIds.has(message.id)}
                                      onRetry={isLatest ? retry : undefined}
                                      retrying={isLatest ? retrying : false}
                                      onChangeDetails={
                                        isLatest
                                          ? () => {
                                              if (liveAvailable) openWhatIf();
                                              else document.getElementById("intent")?.focus();
                                            }
                                          : undefined
                                      }
                                    />
                                  )}
                                </ReplyRecovery>
                              </ActiveIntake>
                            </motion.div>
                          );
                        })}

                        {busy && messages.at(-1)?.role === "user" && (
                          <ReplyByline activity="Reading your question" />
                        )}
                        {liveSnapshot && <LiveInlineTurns snapshot={liveSnapshot} />}
                        {status === "ready" &&
                          latestHalted &&
                          !latestAwaitingDetails &&
                          !stoppedEmpty && (
                            <p
                              role="status"
                              className="flex flex-wrap items-center gap-x-4 border-l-2 border-catch pl-4 text-body text-ink-muted"
                            >
                              The comparison stopped before it finished, so it cannot be
                              shortlisted.
                              <button
                                type="button"
                                disabled={retrying}
                                onClick={retry}
                                className="min-h-11 font-semibold text-accent"
                              >
                                {retrying ? "Retrying comparison…" : "Retry comparison"}
                              </button>
                            </p>
                          )}
                        {stoppedEmpty && (
                          <ErrorState
                            message="The comparison stopped before it finished, so it cannot be shortlisted."
                            onRetry={retry}
                            retrying={retrying}
                            onStartOver={newComparison}
                          />
                        )}
                        {error && !latestAwaitingDetails && (
                          <ErrorState
                            message={friendlyError(error)}
                            onRetry={retry}
                            retrying={retrying}
                            onStartOver={newComparison}
                            offline={connectionLost}
                          />
                        )}
                      </section>
                    </div>
                  </div>
                </main>

                {hasMessages && (
                  <div
                    ref={dockRef}
                    data-material="chrome"
                    className="conversation-dock sticky bottom-0 z-20 border-t border-line bg-page/95 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur-md"
                  >
                    <div className="mx-auto w-full max-w-[52rem] px-4 sm:px-6">
                      <p className="sr-only" role="status" aria-live="polite">
                        {annualSummary
                          ? `Annual view: ${annualSummary.headlineLabel} ${formatZar(annualSummary.headlineZar)} ${annualSummary.cadence}. ${annualSummary.basis}`
                          : ""}
                      </p>
                      <div className="mx-auto grid w-full max-w-[52rem] xl:max-w-[60rem]">
                        <div className="min-w-0">
                          {above && (
                            <button
                              type="button"
                              className="mx-auto block min-h-11 rounded-full bg-shell px-4 text-body text-accent"
                              onClick={jumpToLatest}
                            >
                              New answer below
                              <ArrowDown aria-hidden className="inline size-4" weight="bold" />
                            </button>
                          )}
                          {branches.length > 1 && chatId && (
                            <div className="branch-arrival flex min-h-11 items-center justify-between gap-2 text-body">
                              <span className="truncate">
                                {branches.find((b) => b.id === chatId)?.name}
                              </span>
                              {branches[0].id !== chatId && (
                                <button
                                  type="button"
                                  disabled={busy || !!error || !!openingProductId}
                                  className="min-h-11 shrink-0 text-accent"
                                  onClick={() => {
                                    try {
                                      rememberPosition(chatId);
                                      switchBranch(chatId, branches[0].id, annualSummary);
                                      activateDesk();
                                    } catch {
                                      setNotice("Unable to switch. Check tab storage.");
                                    }
                                  }}
                                >
                                  Back to original
                                </button>
                              )}
                            </div>
                          )}
                          {notice && <p role="alert">{notice}</p>}

                          <div className="flex flex-col pt-1.5">
                            <AnimatePresence initial={false}>
                              {saveToast && !lockOpen && (
                                <motion.div
                                  key="save-toast"
                                  data-save-confirmation=""
                                  role="status"
                                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                                  animate={{ opacity: 1, y: 0, scale: 1 }}
                                  exit={{ opacity: 0, y: 6, transition: spring.snappy }}
                                  transition={spring.gentle}
                                  className="mb-2 flex items-center gap-2.5 rounded-row border border-line-strong bg-shell py-1.5 pl-1.5 pr-1 shadow-lift"
                                >
                                  <span
                                    aria-hidden
                                    className="grid size-5 shrink-0 place-items-center rounded-full bg-verify text-on-verify"
                                  >
                                    <Check aria-hidden className="size-3" weight="bold" />
                                  </span>
                                  <ProviderTile name={saveToast.provider} size="md" />
                                  <p className="min-w-0 flex-1 text-footnote text-ink-muted">
                                    <span className="block truncate font-semibold text-ink">
                                      Kept {saveToast.provider}
                                    </span>
                                    <span className="block truncate">
                                      {saveToast.name}. Find it under Compare.
                                    </span>
                                  </p>
                                  <motion.button
                                    type="button"
                                    onClick={undoSaveToast}
                                    whileTap={press}
                                    transition={spring.snappy}
                                    className="inline-flex min-h-11 shrink-0 items-center rounded-control px-3 text-footnote font-semibold text-accent transition-colors duration-short ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                                  >
                                    Undo
                                  </motion.button>
                                  <motion.button
                                    type="button"
                                    onClick={() => setSaveToast(null)}
                                    aria-label="Dismiss saved message"
                                    whileTap={press}
                                    transition={spring.snappy}
                                    className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-ink-subtle transition-colors duration-short ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                                  >
                                    <X aria-hidden className="size-3.5" />
                                  </motion.button>
                                </motion.div>
                              )}
                            </AnimatePresence>
                            <AnimatePresence initial={false}>
                              {lockError && (
                                <motion.div
                                  key="lock-error"
                                  role="alert"
                                  initial={{ opacity: 0, y: 6 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  exit={{ opacity: 0, y: 4, transition: spring.snappy }}
                                  transition={spring.gentle}
                                  className="mb-2 flex items-start gap-2 rounded-row border border-warn/35 bg-warn-soft/70 px-4 py-3 text-footnote text-ink"
                                >
                                  <WarningCircle
                                    className="mt-px size-4 shrink-0 text-warn"
                                    aria-hidden
                                    weight="fill"
                                  />
                                  <span className="flex-1 text-pretty">{lockError}</span>
                                  <motion.button
                                    type="button"
                                    onClick={() => setLockError(null)}
                                    aria-label="Dismiss lock message"
                                    whileTap={press}
                                    transition={spring.snappy}
                                    className="-mr-2 -my-2 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-ink-subtle transition-colors duration-short ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-warn/15 [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                                  >
                                    <X className="size-3.5" aria-hidden />
                                  </motion.button>
                                </motion.div>
                              )}
                            </AnimatePresence>
                            <div>
                              {" "}
                              <div className="min-w-0 flex-1">
                                <IntentBar
                                  chatId={chatId}
                                  profile={profile}
                                  online={online}
                                  busy={busy}
                                  streaming={status === "streaming"}
                                  onSubmit={submitIntent}
                                  onStop={halt}
                                  history={messages}
                                  onVoiceMessages={appendVoice}
                                  onLiveSnapshot={setLiveSnapshot}
                                  halted={haltedIds}
                                  dock="docked"
                                  medicalPlans={
                                    annualSummary?.category === "medical" ? annualSummary.count : 0
                                  }
                                  whatIfAvailable={liveAvailable}
                                  onWhatIf={openWhatIf}
                                  savedChecks={
                                    savedChecksReady ? savedChecksState.checks : undefined
                                  }
                                  savedChecksHint={
                                    savedChecksReady &&
                                    savedChecksState.checks.length > 0 &&
                                    !savedChecksState.invoked
                                  }
                                  onInvokeSavedCheck={invokeSavedCheck}
                                  onRemoveSavedCheck={undoSavedCheckForKey}
                                  onClearSavedChecks={clearSavedChecks}
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <WhatIfSheet
              message={whatIfMessage}
              profile={profile}
              verified={whatIfVerified}
              open={whatIfOpen}
              onClose={() => setWhatIfOpen(false)}
            />

            {(compareOpen || saved.length > 0) && (
              <CompareSavedSheet
                open={compareOpen}
                onClose={() => setCompareOpen(false)}
                total={saved.length}
                groups={savedGroups}
                onRemove={unsaveQuote}
                onRestore={restoreSavedQuote}
                onKeepOnly={keepOnlySaved}
                onClear={clearSaved}
                onReopen={reopenSaved}
                chatId={chatId}
              />
            )}

            {quote && (
              <LockQuoteSheet
                key={`${quote.decisionId ?? quote.productId}-${lockSession}`}
                quote={quote}
                open={lockOpen}
                onClose={closeQuote}
                profile={profile}
              />
            )}

            <AnimatePresence>
              {onboardingOpen && (
                <OnboardingFlow
                  key={`onboarding-${onboardingNonce}`}
                  initial={onboardingInitial}
                  onComplete={completeOnboarding}
                  onDismiss={dismissOnboarding}
                  onMetric={recordMetric}
                />
              )}
            </AnimatePresence>
          </DeskScope>
        </QuoteProvider>
      </IntakeProvider>
    </MotionConfig>
  );
}
