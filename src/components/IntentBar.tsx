"use client";
import { speechRecognitionCtor, type SpeechRecognitionLike } from "@/lib/recognition";
import { readHousehold } from "@/lib/household-preference";
import { tabOnly } from "@/lib/branches";
import type { UIMessage } from "ai";
import dynamic from "next/dynamic";
// Keep the streaming chat mounted when the follow-up tools first load.
// Suspending the route disconnects useChat and cancels the pending reply.
const WorkingArea = dynamic(() => import("./WorkingArea"), { loading: () => null });
const BudgetFeedback = dynamic(
  () => import("./WorkingArea").then((module) => module.BudgetFeedback),
  { loading: () => null },
);
import type { LiveSnapshot } from "./LiveVoice";
const LiveVoice = dynamic(() => import("./LiveVoice"), {
  ssr: false,
  loading: () => <p role="status">Opening live voice…</p>,
});
const ComposerCommands = dynamic(() => import("./ComposerCommands"), { loading: () => null });
import { LanguageStarters, useReading } from "./ReadingPreferences";
import { DraftControls } from "./DraftControls";
import { useQuoteDrop } from "./QuoteDrop";
import { Paperclip } from "@phosphor-icons/react/dist/csr/Paperclip";
import { signal } from "@/lib/quality";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { ArrowUp } from "@phosphor-icons/react/dist/csr/ArrowUp";
import { BookmarkSimple } from "@phosphor-icons/react/dist/csr/BookmarkSimple";
import { Camera } from "@phosphor-icons/react/dist/csr/Camera";
import { Microphone } from "@phosphor-icons/react/dist/csr/Microphone";
import { Waveform } from "@phosphor-icons/react/dist/csr/Waveform";
import { Plus } from "@phosphor-icons/react/dist/csr/Plus";
import { SlidersHorizontal } from "@phosphor-icons/react/dist/csr/SlidersHorizontal";
import { Stop } from "@phosphor-icons/react/dist/csr/Stop";
import { X } from "@phosphor-icons/react/dist/csr/X";
import { CaretDown } from "@phosphor-icons/react/dist/csr/CaretDown";
import { ClockCounterClockwise } from "@phosphor-icons/react/dist/csr/ClockCounterClockwise";
import { useAppReducedMotion } from "./motion/primitives";
import { AnimatePresence, motion } from "motion/react";
import { duration, ease, press, spring } from "@/lib/motion";
import { useVoice, VoiceSettings } from "./Voice";
import { Sheet } from "./ui/Sheet";
import { VoiceBloom } from "./VoiceBloom";
import { DictationVisualizer } from "./DictationVisualizer";
import { BET_PHOTO, BET_VOICE } from "@/lib/bets";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import {
  REPLY_EVENT,
  type ReplyTarget,
  dispatchFillIntent,
  FILL_INTENT_EVENT,
  type FillIntentDetail,
  replyToOffer,
} from "@/lib/refine-event";
import { buildComposerPicker, type ComposerOption } from "@/lib/composer-picker";
import { composerScope, type ComposerScope } from "@/lib/composer-scope";
import { looksLikeQuoteText } from "@/lib/import-quote";
import { clearPromptHistory, readPromptHistory, rememberPrompt } from "@/lib/prompt-history";
import { ENTRY_SUGGESTIONS } from "@/lib/entry-data";
import { savedCheckAgeLabel, type SavedCheck } from "@/lib/saved-checks";
import { savedCheckDueNote } from "@/components/RateCardNote";
import { Tooltip } from "@/components/ui/Tooltip";
import { IconSwap } from "@/components/ui/IconSwap";
import { Disclosure } from "@/components/ui/Accordion";
import { Select } from "@/components/ui/Select";
import { Checkbox } from "@/components/ui/Checkbox";

/** The unsent follow-up in this tab, kept in session storage like the transcript it becomes. */
export const COMPOSER_DRAFT_KEY = "truequote.composer";

const MAX_FIELD_HEIGHT = 128;
const COMPACT_QUERY = "(max-width: 359px)";
const subscribeCompact = (onChange: () => void) => {
  const query = window.matchMedia(COMPACT_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};
const getCompact = () => window.matchMedia(COMPACT_QUERY).matches;

const subscribeVoiceSupport = () => () => {};
const getVoiceSupported = () => speechRecognitionCtor() !== null;
const getVoiceUnsupportedOnServer = () => false;

/** Sentinel for the photo panel choice that names no plan in the rate tables. */
const PHOTO_NOT_IN_TABLES = "not-in-tables";

/**
 * One composer, two positions. Inline under the empty-state question, docked
 * to the bottom of the viewport once a comparison exists. While a run is in
 * flight a stop control takes the leading edge (never Send's slot, so a
 * repeat tap on Send cannot halt the run it started).
 *
 * Keep the textarea mounted during scrolling so a tap can open the native keyboard.
 */
export function IntentBar({
  busy,
  streaming,
  onSubmit,
  onVoiceMessages,
  onDraftChange,
  onLiveSnapshot,
  onStop,
  chatId,
  profile,
  online = true,
  dock = "inline",
  history,
  halted,
  medicalPlans,
  whatIfAvailable = false,
  onWhatIf,
  savedChecks,
  savedChecksHint = false,
  onInvokeSavedCheck,
  onRemoveSavedCheck,
  onClearSavedChecks,
}: {
  chatId?: string | null;
  profile?: import("@/lib/profile").Profile;
  online?: boolean;
  busy: boolean;
  streaming: boolean;
  onSubmit: (text: string, reply?: ReplyTarget, once?: boolean) => void;
  onDraftChange?: (hasDraft: boolean) => void;
  onVoiceMessages?: (messages: UIMessage[]) => void;
  onLiveSnapshot?: (snapshot: LiveSnapshot | null) => void;
  onStop?: () => void;
  dock?: "inline" | "docked";
  history?: UIMessage[];
  halted?: ReadonlySet<string>;
  medicalPlans?: number;
  whatIfAvailable?: boolean;
  onWhatIf?: () => void;
  /** Kept comparison intents for the menu above the composer. Undefined hides the button. */
  savedChecks?: readonly SavedCheck[];
  /** Teaches the placeholder once, until a saved check is first reopened. */
  savedChecksHint?: boolean;
  onInvokeSavedCheck?: (key: string) => void;
  onRemoveSavedCheck?: (key: string) => void;
  onClearSavedChecks?: () => void;
}) {
  const quote = useQuoteDrop();
  const [house, refreshHouse] = useState<ReturnType<typeof readHousehold>>(null);
  const [drag, dragging] = useState(false);
  const [reply, setReply] = useState<ReplyTarget | null>(null);
  const referenceId = useId();
  const queueKey = chatId ? "truequote.outbox." + chatId : null;
  const [outbox, updateQueue] = useState<{ key: string | null; items: string[] }>({
    key: null,
    items: [],
  });
  const [queueWarning, warnQueue] = useState(false);
  const queue = outbox.key === queueKey ? outbox.items : [];
  function enqueue(items: string[]) {
    updateQueue({ key: queueKey, items });
    try {
      if (!queueKey) throw Error();
      if (items.length) sessionStorage.setItem(queueKey, JSON.stringify(items));
      else sessionStorage.removeItem(queueKey);
      warnQueue(false);
    } catch {
      warnQueue(true);
    }
  }
  useEffect(() => {
    const task = requestAnimationFrame(() => {
      if (!queueKey) return;
      try {
        const items = JSON.parse(sessionStorage.getItem(queueKey) ?? "[]");
        if (Array.isArray(items))
          updateQueue((old) =>
            old.key === queueKey
              ? old
              : {
                  key: queueKey,
                  items: items.filter((i) => typeof i === "string" && i.trim()).slice(0, 4),
                },
          );
      } catch {
        warnQueue(true);
      }
    });
    return () => cancelAnimationFrame(task);
  }, [queueKey]);
  const [once, onlyOnce] = useState(false);
  const [value, setValue] = useState("");
  const hasDraft = Boolean(value.trim());
  useEffect(() => onDraftChange?.(hasDraft), [hasDraft, onDraftChange]);
  // An untouched draft restored from this tab: offered back, never sent, and
  // one tap clears it. Typing or filling hides the prompt on its own.
  const [restoredDraft, setRestoredDraft] = useState<string | null>(null);
  const [checksOpen, setChecksOpen] = useState(false);
  const [extrasOpen, setExtrasOpen] = useState(false);
  const extrasId = useId();
  const [pasteOffer, setPasteOffer] = useState<string | null>(null);
  const [promptHistory, setPromptHistory] = useState<string[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState("");
  const [paletteIndex, setPaletteIndex] = useState(0);
  const [scopeOpen, setScopeOpen] = useState(false);
  const [scopeQuery, setScopeQuery] = useState("");
  const [scopeOverride, setScopeOverride] = useState<{ key: string; scope: ComposerScope } | null>(
    null,
  );
  const [scopeDismissedKey, setScopeDismissedKey] = useState<string | null>(null);
  const paletteRef = useRef<HTMLDivElement>(null);
  const paletteInputRef = useRef<HTMLInputElement>(null);
  const scopeRef = useRef<HTMLDivElement>(null);
  const historyRef = useRef<HTMLDivElement>(null);
  // One clock reading at mount: the age and due notes in the menu only need
  // day-level truth, and render stays free of impure calls.
  const [mountedAt] = useState(() => Date.now());
  const checksRef = useRef<HTMLDivElement>(null);
  const optionsRef = useRef<HTMLButtonElement>(null);
  const bookmarkRef = useRef<HTMLButtonElement>(null);
  const compact = useSyncExternalStore(subscribeCompact, getCompact, () => false);
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const draftLoaded = useRef(false);
  const statusId = useId();
  const pickerListId = useId();
  const [pickerActive, setPickerActive] = useState<{ key: string; id: string } | null>(null);
  const reduceMotion = useAppReducedMotion();
  const voiceSession = useVoice();
  const { copy, words, language } = useReading();
  const [voiceOverride, setVoiceLang] = useState("");
  const voiceLang = voiceOverride || language;
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [studio, setStudio] = useState(false);
  const [live, setLive] = useState(false);
  const [liveAvailable, setLiveAvailable] = useState(false);
  useEffect(() => {
    if (!BET_VOICE || !navigator.mediaDevices?.getUserMedia || !window.AudioContext) return;
    const controller = new AbortController();
    void fetch("/api/realtime", { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => setLiveAvailable(data?.available === true))
      .catch(() => {});
    return () => controller.abort();
  }, []);
  const studioOpener = useRef<HTMLButtonElement>(null);
  const [capture, setCapture] = useState<"idle" | "opening" | "listening" | "finishing">("idle");
  const listening = capture !== "idle";
  const [preview, setPreview] = useState("");
  const [voiceError, setVoiceError] = useState("");
  const [photoOpen, setPhotoOpen] = useState(false);
  const [photoChoice, setPhotoChoice] = useState(PHOTO_NOT_IN_TABLES);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const voiceSupported = useSyncExternalStore(
    subscribeVoiceSupport,
    getVoiceSupported,
    getVoiceUnsupportedOnServer,
  );
  function endCapture() {
    const recognition = recognitionRef.current;
    if (!recognition) return;
    recognitionRef.current = null;
    setPreview("");
    recognition.onresult = null;
    recognition.onaudiostart = null;
    recognition.onaudioend = null;
    recognition.onerror = null;
    recognition.onend = null;
    try {
      if (recognition.abort) recognition.abort();
      else recognition.stop();
    } catch {
      /* Already ended. */
    }
    setCapture("idle");
  }
  useEffect(() => () => endCapture(), []);
  if (busy && studio) setStudio(false);
  useEffect(() => {
    if (busy) endCapture();
  }, [busy]);

  const appendTranscript = (raw: string) => {
    const transcript = raw.trim();
    if (!transcript) return;
    setValue((previous) => {
      const base = previous.trimEnd();
      return base ? `${base} ${transcript}` : transcript;
    });
    if (!studio) fieldRef.current?.focus();
  };

  const toggleVoice = () => {
    if (capture === "finishing") return;
    if (listening) {
      try {
        setPreview("");
        setCapture("finishing");
        recognitionRef.current?.stop();
      } catch {
        endCapture();
      }
      return;
    }
    const Ctor = speechRecognitionCtor();
    if (!Ctor) return;
    voiceSession?.interrupt();
    setVoiceError("");
    const recognition = new Ctor();
    recognition.lang = voiceLang;
    recognition.continuous = !voiceSession?.conversation;
    recognition.interimResults = true;
    const heard = () => {
      if (recognitionRef.current === recognition)
        setCapture((phase) => (phase === "opening" ? "listening" : phase));
    };
    recognition.onaudiostart = heard;
    recognition.onaudioend = () => {
      if (recognitionRef.current === recognition) setCapture("finishing");
    };
    let committed = 0;
    recognition.onresult = (event) => {
      if (recognitionRef.current !== recognition) return;
      heard();
      // The browser can replace or remove the entire provisional suffix.
      const pending: string[] = [];
      for (let index = committed; index < event.results.length; index += 1) {
        const result = event.results[index];
        const words = result?.[0]?.transcript.trim() ?? "";
        if (result?.isFinal === false) pending.push(words);
        else {
          appendTranscript(words);
          committed = index + 1;
        }
      }
      setPreview(pending.join(" "));
    };
    recognition.onerror = (event) => {
      endCapture();
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setVoiceError("Microphone access was denied. Allow microphone access, then try again.");
      } else if (event.error === "no-speech") {
        setVoiceError("No speech was heard. Try voice input again.");
      } else if (event.error === "audio-capture") {
        setVoiceError("No microphone was found on this device. Type instead.");
      } else if (event.error === "network") {
        setVoiceError("Voice input needs a network connection in this browser. Type instead.");
      } else {
        setVoiceError("Voice input did not work on this device. Type instead.");
      }
    };
    recognition.onend = () => {
      if (recognitionRef.current === recognition) {
        recognitionRef.current = null;
        setPreview("");
        setCapture("idle");
      }
    };
    recognitionRef.current = recognition;
    try {
      setCapture("opening");
      recognition.start();
    } catch {
      endCapture();
      setVoiceError("Voice input did not work on this device. Type instead.");
    }
  };

  useEffect(() =>
    voiceSession?.capture((start) => {
      if (!start) {
        endCapture();
        return;
      }
      if (!busy && !value.trim() && !recognitionRef.current && BET_VOICE && voiceSupported)
        toggleVoice();
    }),
  );

  // Wizard-of-Oz photo intake: the image itself is never uploaded, fetched or
  // sent anywhere. Selecting one only opens the panel below, where the person
  // picks the matching rate-table row (or says it is not in the tables) and a
  // confirm fills the composer for them to edit and send themselves.
  const handlePhotoSelect = (file: File | null) => {
    if (!file) return;
    setPhotoChoice(PHOTO_NOT_IN_TABLES);
    setPhotoOpen(true);
  };

  const confirmPhotoChoice = () => {
    if (photoChoice === PHOTO_NOT_IN_TABLES) {
      dispatchFillIntent(
        "My current cover is not in your tables. Compare medical aid for my household.",
      );
    } else {
      const plan = MEDICAL_PLANS.find((row) => row.id === photoChoice);
      if (!plan) return;
      dispatchFillIntent(
        `My current cover is ${plan.scheme} ${plan.plan}. Compare medical aid for my household.`,
      );
    }
    setPhotoOpen(false);
  };

  // Restore the unsent draft from this tab, then keep it there as it changes.
  // Session-scoped like the transcript: closing the tab discards it.
  /* oxlint-disable react/set-state-in-effect -- restoring the tab draft from session storage */
  useEffect(() => {
    signal("editable");
    draftLoaded.current = true;
    setPromptHistory(readPromptHistory());
    try {
      const draft = fieldRef.current?.value || window.sessionStorage.getItem(COMPOSER_DRAFT_KEY);
      if (draft) {
        setValue(draft);
        setRestoredDraft(draft);
      }
    } catch {
      // A refused store only costs the restored draft, not this view.
    }
  }, []);

  // Ctrl/Command+K opens the desktop command palette from anywhere on the desk.
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteQuery("");
        setPaletteIndex(0);
        setPaletteOpen(true);
        setExtrasOpen(false);
        setChecksOpen(false);
        setHistoryOpen(false);
        setScopeOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Land focus in the palette search as soon as it opens, whatever opened it.
  useEffect(() => {
    if (!paletteOpen) return;
    const frame = requestAnimationFrame(() => {
      paletteInputRef.current?.focus();
      paletteInputRef.current?.select();
    });
    return () => cancelAnimationFrame(frame);
  }, [paletteOpen]);

  // Close the palette, history and scope popover on an outside press or Escape.
  useEffect(() => {
    if (!paletteOpen && !scopeOpen && !historyOpen) return;
    const press = (event: PointerEvent) => {
      if (paletteOpen && !paletteRef.current?.contains(event.target as Node)) {
        setPaletteOpen(false);
      }
      if (scopeOpen && !scopeRef.current?.contains(event.target as Node)) {
        setScopeOpen(false);
      }
      if (historyOpen && !historyRef.current?.contains(event.target as Node)) {
        setHistoryOpen(false);
      }
    };
    const escape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (paletteOpen) setPaletteOpen(false);
      if (scopeOpen) setScopeOpen(false);
      if (historyOpen) setHistoryOpen(false);
      if (paletteOpen || scopeOpen || historyOpen) fieldRef.current?.focus();
    };
    document.addEventListener("pointerdown", press);
    window.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", press);
      window.removeEventListener("keydown", escape);
    };
  }, [paletteOpen, scopeOpen, historyOpen]);
  /* oxlint-enable react/set-state-in-effect */

  useEffect(() => {
    if (!draftLoaded.current) return;
    try {
      if (value) window.sessionStorage.setItem(COMPOSER_DRAFT_KEY, value);
      else window.sessionStorage.removeItem(COMPOSER_DRAFT_KEY);
    } catch {
      // A full or refused store only costs the restored draft.
    }
  }, [value]);

  // An example chip fills the composer (for editing) instead of sending.
  useLayoutEffect(() => {
    const onReply = (event: Event) => {
      setReply((event as CustomEvent<ReplyTarget>).detail);
      fieldRef.current?.focus();
    };
    const onFill = (event: Event) => {
      const detail = (event as CustomEvent<FillIntentDetail>).detail;
      const text = detail?.promptText;
      if (!text) return;
      if (!detail.append) setReply(null);
      setValue((previous) =>
        detail.append && previous.trim() ? previous.trimEnd() + "\n" + text : text,
      );
      fieldRef.current?.focus();
    };
    window.addEventListener(FILL_INTENT_EVENT, onFill);
    window.addEventListener(REPLY_EVENT, onReply);
    return () => {
      window.removeEventListener(REPLY_EVENT, onReply);
      window.removeEventListener(FILL_INTENT_EVENT, onFill);
    };
  }, []);

  useLayoutEffect(() => {
    const field = fieldRef.current;
    if (!field) return;
    if (!value) {
      field.style.height = "";
      return;
    }
    // Native sizing follows wrapping, zoom and toolbar width without resetting
    // the scroll position of a long draft on every keystroke.
    if (!globalThis.CSS?.supports?.("field-sizing", "content")) {
      const top = field.scrollTop;
      field.style.height = "auto";
      field.style.height = `${Math.min(field.scrollHeight, MAX_FIELD_HEIGHT)}px`;
      field.scrollTop = top;
    }
  }, [value, compact]);

  // Only a change in size can push the active form below the fold. Avoid
  // forcing a layout and asking the browser to scroll on every character.
  useEffect(() => {
    const field = fieldRef.current;
    const form = field?.form;
    if (dock !== "inline" || !form || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      if (
        field === document.activeElement &&
        field.value &&
        form.getBoundingClientRect().bottom > window.innerHeight
      ) {
        form.scrollIntoView({ block: "nearest", behavior: "instant" });
      }
    });
    observer.observe(form);
    return () => observer.disconnect();
  }, [dock]);

  const picker = useMemo(
    () =>
      history && !reply && !busy
        ? buildComposerPicker(value, history, copy.commands, halted)
        : null,
    [busy, copy.commands, halted, history, reply, value],
  );
  const choosing = picker !== null;
  const pickerKey = picker
    ? `${picker.kind}:${picker.query}:${picker.options
        .map((option) => `${option.id}:${option.label}`)
        .join("|")}`
    : "";
  const activePickerIndex =
    picker && pickerActive?.key === pickerKey
      ? picker.options.findIndex((option) => option.id === pickerActive.id)
      : -1;
  const activePickerOption =
    picker && activePickerIndex >= 0 ? picker.options[activePickerIndex] : null;
  const activePickerDomId =
    activePickerIndex >= 0 ? `${pickerListId}-option-${activePickerIndex}` : undefined;
  const [undo, remember] = useState<{ before: string; after: string } | null>(null);
  const chooseComposerOption = (option: ComposerOption) => {
    if (!picker) return;
    setPickerActive(null);
    setValue(option.kind === "command" ? option.label : picker.offerPrefix);
    if (option.kind === "offer") {
      replyToOffer(option.offer, "the catch", option.offer.finePrintCatch, option.turnId, "catch");
    }
    fieldRef.current?.focus();
  };
  const dismissComposer = () => {
    if (!picker) return;
    setPickerActive(null);
    setValue(picker.dismissText);
    fieldRef.current?.focus();
  };
  const submit = (text: string) => {
    if (choosing) return;
    remember(null);
    const trimmed = text.trim();
    if (!trimmed || busy || !online) return;
    setPromptHistory(rememberPrompt(trimmed));
    setPasteOffer(null);
    setHistoryOpen(false);
    try {
      window.sessionStorage.removeItem(COMPOSER_DRAFT_KEY);
    } catch {
      // The saved-value effect clears it again on the next render.
    }
    // A quoted price must never become a new budget, loan or cover input.
    const message =
      reply && !reply.turn
        ? "Regarding " + reply.provider + " " + reply.name + " (" + reply.field + ")\n" + trimmed
        : trimmed;
    setVoiceOpen(false);
    setStudio(false);
    setExtrasOpen(false);
    voiceSession?.prepare();
    endCapture();
    if (once) onSubmit(message, reply?.turn ? reply : undefined, true);
    else if (reply?.turn) onSubmit(message, reply);
    else onSubmit(message);
    onlyOnce(false);
    setReply(null);
    setValue("");
    setRestoredDraft(null);
    // Give touch users the full viewport to read the reply.
    if (compact || window.matchMedia("(pointer: coarse)").matches) fieldRef.current?.blur();
    else fieldRef.current?.focus();
  };

  const handleForm = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submit(value);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key === "ArrowUp" && event.altKey && hasExtras && !busy) {
      event.preventDefault();
      setExtrasOpen(true);
      optionsRef.current?.focus();
      return;
    }
    if (event.key === "ArrowUp" && !value && promptHistory.length > 0 && !picker && !busy) {
      event.preventDefault();
      setValue(promptHistory[0]);
      return;
    }

    if (picker) {
      if (event.key === "Escape") {
        event.preventDefault();
        setPickerActive(null);
        setValue(picker.dismissText);
        return;
      }
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        if (picker.options.length > 0) {
          event.preventDefault();
          const count = picker.options.length;
          const next =
            event.key === "ArrowDown"
              ? activePickerIndex < 0
                ? 0
                : (activePickerIndex + 1) % count
              : activePickerIndex < 0
                ? count - 1
                : (activePickerIndex - 1 + count) % count;
          setPickerActive({ key: pickerKey, id: picker.options[next].id });
        }
        return;
      }
      if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
        event.preventDefault();
        if (activePickerOption) chooseComposerOption(activePickerOption);
        return;
      }
    }
    if (!busy && event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit(value);
    }
  };

  const handleFocus = () => {
    refreshHouse(tabOnly() ? null : readHousehold());
  };

  // Taps on the pill's icon and padding land on the form, not the textarea;
  // focus the (already mounted) field inside the tap's own gesture so the
  // keyboard still comes up.
  const focusField = () => fieldRef.current?.focus();

  useEffect(() => {
    if (!extrasOpen || dock !== "inline") return;
    const frame = requestAnimationFrame(() =>
      document.getElementById(extrasId)?.scrollIntoView?.({ block: "nearest" }),
    );
    return () => cancelAnimationFrame(frame);
  }, [dock, extrasId, extrasOpen]);

  // Escape closes the innermost layer first. Keep draft and voice state intact.
  useEffect(() => {
    if (!extrasOpen || checksOpen) return;
    const outside = (event: PointerEvent) => {
      if (!checksRef.current?.contains(event.target as Node)) setExtrasOpen(false);
    };
    const escape = (event: globalThis.KeyboardEvent) => {
      if (
        event.key !== "Escape" ||
        event.defaultPrevented ||
        event.isComposing ||
        !checksRef.current?.contains(event.target as Node)
      )
        return;
      setExtrasOpen(false);
      optionsRef.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [extrasOpen, checksOpen]);

  // The saved-checks menu closes on Escape and on a tap outside it. The field
  // stays mounted throughout, so closing never costs keyboard focus by itself.
  useEffect(() => {
    if (!checksOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (checksRef.current && !checksRef.current.contains(event.target as Node)) {
        setChecksOpen(false);
      }
    };
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        setChecksOpen(false);
        (bookmarkRef.current ?? fieldRef.current)?.focus();
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [checksOpen]);

  // Opening the menu lands focus on its first row; with nothing kept there is
  // no row to land on and focus stays on the toggle, which is the whole menu.
  useEffect(() => {
    if (!checksOpen) return;
    checksRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
  }, [checksOpen, savedChecks?.length]);

  // Arrow keys walk the kept checks while the menu is open. The rows stay
  // ordinary tab stops too, so touch and keyboard reach the same list.
  const handleChecksKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (
      event.key !== "ArrowDown" &&
      event.key !== "ArrowUp" &&
      event.key !== "Home" &&
      event.key !== "End"
    ) {
      return;
    }
    const items = [
      ...(checksRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []),
    ];
    if (items.length === 0) return;
    event.preventDefault();
    const current = items.indexOf(document.activeElement as HTMLElement);
    let nextIndex = 0;
    if (event.key === "ArrowDown") nextIndex = current < 0 ? 0 : (current + 1) % items.length;
    else if (event.key === "ArrowUp")
      nextIndex = current < 0 ? items.length - 1 : (current - 1 + items.length) % items.length;
    else if (event.key === "End") nextIndex = items.length - 1;
    items[nextIndex]?.focus();
  };

  // Removing from the menu unmounts the clicked control, so focus returns to
  // the toggle that owns the menu instead of falling to the page.
  const removeSavedCheck = (check: SavedCheck) => {
    if (busy || !onRemoveSavedCheck) return;
    onRemoveSavedCheck(check.key);
    (bookmarkRef.current ?? fieldRef.current)?.focus();
  };

  const clearSavedChecks = () => {
    if (busy || !onClearSavedChecks) return;
    onClearSavedChecks();
    (bookmarkRef.current ?? fieldRef.current)?.focus();
  };

  // A saved check fills the box for editing, exactly like an example row: it
  // never sends, and the engines price the edited ask from scratch.
  const pickSavedCheck = (check: SavedCheck) => {
    if (busy) return;
    setValue(check.fillText);
    setChecksOpen(false);
    setExtrasOpen(false);
    onInvokeSavedCheck?.(check.key);
    fieldRef.current?.focus();
  };

  const status = busy
    ? streaming
      ? "Reply in progress. You can draft your next question."
      : "Matching figures"
    : value.trim()
      ? "Enter to send, Shift + Enter for a new line"
      : "";

  // Voice feedback rides the same status line: an error or the listening state
  // shows in either dock position, everything else keeps its old conditions.
  const displayStatus = voiceError
    ? voiceError
    : capture === "opening"
      ? "Opening microphone…"
      : capture === "finishing"
        ? "Finishing dictation…"
        : listening
          ? "Listening. Choose Stop, then review your draft."
          : status;
  const showStatus = (dock === "docked" && (status || busy)) || voiceError !== "" || listening;

  const shell = dock === "docked" ? "flex flex-col gap-1" : "flex flex-col gap-2";
  const width = dock === "docked" ? "w-full" : "mx-auto w-full max-w-[52rem]";

  const queueAction = queueKey &&
    (busy || !online) &&
    value.trim() &&
    !reply &&
    queue.length < 4 && (
      <button
        type="button"
        className={busy ? "min-h-11 ml-auto px-2 font-medium text-accent" : "min-h-11 text-ink"}
        aria-label="Queue draft for review"
        onClick={() => {
          enqueue([...queue, value]);
          setValue("");
        }}
      >
        Queue draft<span className={busy ? "sr-only" : undefined}> for review</span>
      </button>
    );
  const canSend = !choosing && !busy && online && !!value.trim();
  const formClassName = `composer-focus-ring relative flex items-center gap-1 rounded-input border border-line bg-shell p-1.5 shadow-composer ${dock === "inline" ? "entry-field" : ""}`;
  const fieldClassName =
    "composer-field min-w-0 block max-h-32 min-h-11 resize-none bg-transparent px-2 py-2 text-field text-ink outline-none placeholder:text-ink-muted";
  const placeholder =
    dock === "docked"
      ? busy
        ? "Draft a follow-up…"
        : savedChecksHint
          ? compact
            ? "Open check…"
            : "Ask or open a check…"
          : "Follow up…"
      : "Ask QuoteDesk…";
  const hasExtras =
    checksOpen ||
    BET_PHOTO ||
    (BET_VOICE && (voiceSupported || liveAvailable)) ||
    (whatIfAvailable && !!onWhatIf) ||
    !!history;

  const latestUserId = history?.at(-1)?.id ?? "";
  const computedScope = useMemo(() => composerScope(history), [history]);
  const activeScope = scopeOverride?.key === latestUserId ? scopeOverride.scope : computedScope;
  const scopeHidden = !!activeScope && scopeDismissedKey === latestUserId;
  const scopeChoices = ENTRY_SUGGESTIONS.map((entry) => ({
    id: entry.id,
    label: entry.label,
    prompt: entry.prompt,
  }));
  const visibleScopeChoices = scopeChoices.filter((choice) =>
    choice.label.toLowerCase().includes(scopeQuery.trim().toLowerCase()),
  );
  const paletteActions = [
    ...ENTRY_SUGGESTIONS.map((entry) => ({
      id: `ask:${entry.id}`,
      label: entry.label,
      hint: "Compare",
      run: () => dispatchFillIntent(entry.prompt),
    })),
    {
      id: "import",
      label: "Import a quote",
      hint: "On this device",
      run: () => quote.open(),
    },
    {
      id: "renewal",
      label: "Check medical aid renewal",
      hint: "2027 tables",
      run: () => {
        try {
          window.location.assign("/renewal?from=desk");
        } catch {
          /* Navigation is unavailable in a test shell. */
        }
      },
    },
    ...(savedChecks ?? []).map((check) => ({
      id: `saved:${check.key}`,
      label: check.label,
      hint: check.detail,
      run: () => pickSavedCheck(check),
    })),
  ];
  const paletteWords = paletteQuery.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const visiblePalette = paletteActions.filter((action) =>
    paletteWords.every((word) => `${action.label} ${action.hint}`.toLowerCase().includes(word)),
  );
  const runPaletteAction = (action: (typeof paletteActions)[number] | undefined) => {
    if (!action) return;
    setPaletteOpen(false);
    setPaletteQuery("");
    setPaletteIndex(0);
    action.run();
  };
  const latestAssistant = history
    ? [...history].reverse().find((message) => message.role === "assistant")
    : undefined;
  const awaitingIntake =
    latestAssistant?.parts?.some(
      (part) => part.type === "data-spec" && JSON.stringify(part).includes("IntakeCard"),
    ) ?? false;
  const contextualAsks = (() => {
    if (!activeScope || awaitingIntake || !history?.some((message) => message.role === "assistant"))
      return [];
    const label = activeScope.label.toLowerCase();
    if (label.includes("medical")) {
      return ["Add my partner to this medical aid", "What if I lower my budget?"];
    }
    if (label.includes("insurance") || label.includes("cover")) {
      return ["What if I raise my cover?", "Add a second driver"];
    }
    if (label.includes("loan") || label.includes("credit") || label.includes("card")) {
      return ["What if I pay R500 more a month?", "What if I shorten the term?"];
    }
    return [];
  })();

  // Tools grow away from the typing position in both layouts.
  const draftTools = (
    <>
      {house && !value && !reply && !busy && dock === "inline" && (
        <button
          type="button"
          className="min-h-11 text-left text-body text-ink"
          onClick={() => {
            setValue(
              "Compare medical aid for " +
                house.adults +
                (house.adults === 1 ? " adult" : " adults") +
                " and " +
                house.children +
                (house.children === 1 ? " child" : " children"),
            );
            focusField();
          }}
        >
          Use saved household for medical aid
        </button>
      )}
      {undo && value && (value === undo.before || value === undo.after) && (
        <button
          type="button"
          className="min-h-11 self-start px-2 text-ink"
          onClick={() => {
            setValue(value === undo.before ? undo.after : undo.before);
            focusField();
          }}
        >
          {value === undo.before ? "Redo edit" : "Undo edit"}
        </button>
      )}
      {picker ? (
        <ComposerCommands
          picker={picker}
          activeIndex={activePickerIndex}
          listboxId={pickerListId}
          language={language}
          onChoose={chooseComposerOption}
          onDismiss={dismissComposer}
        />
      ) : drag ? (
        <p className="rounded-input bg-inset p-3 text-body text-ink">
          Drop up to four quotes for local review
        </p>
      ) : (
        !reply &&
        !busy &&
        value.trim() && (
          <DraftControls
            profile={profile}
            medicalPlans={medicalPlans}
            text={value}
            followUp={dock === "docked"}
            fill={(v) => {
              if (value !== v) remember({ before: value, after: v });
              setValue(v);
              focusField();
            }}
          />
        )
      )}
      {dock === "inline" && !value && !busy && <LanguageStarters />}
      {profile && !!value.trim() && !busy && !choosing && (
        <Disclosure
          label={once ? "This question only" : "Profile and context"}
          triggerClassName="py-2 text-ink"
          className="text-body"
          contentClassName="pb-0"
        >
          <div className="max-h-44 overflow-y-auto">
            <p>
              Profile values come from saved details and previous answers. Change them in Settings.
              Existing chat history stays in context.
            </p>
            <p>
              {[
                profile.location,
                profile.adults ? profile.adults + " adults" : "",
                profile.children ? profile.children + " children" : "",
                profile.dateOfBirth ? "Date of birth on file" : "",
                profile.monthlyIncomeZar ? "Income on file" : "",
              ]
                .filter(Boolean)
                .join(", ")}
            </p>
            <label className="flex min-h-11 items-center gap-2">
              <Checkbox checked={once} onCheckedChange={onlyOnce} />
              Skip the profile for this question and leave it unchanged
            </label>
          </div>
        </Disclosure>
      )}
    </>
  );

  return (
    <div
      className={shell}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) {
          e.preventDefault();
          dragging(true);
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) dragging(false);
      }}
      onDrop={(e) => {
        dragging(false);
        if (e.dataTransfer.files.length) {
          e.preventDefault();
          quote.open(Array.from(e.dataTransfer.files));
        }
      }}
      onPaste={(e) => {
        if (e.clipboardData.files.length) {
          e.preventDefault();
          quote.open(Array.from(e.clipboardData.files));
        }
      }}
    >
      {!online && (
        <p role="status" className="pb-2 text-callout text-catch">
          You’re offline. Queue drafts here and review them when connected. Nothing sends
          automatically.
          {history?.some((m) => m.role === "assistant") && !busy && !value && (
            <button
              type="button"
              className="block min-h-11 font-medium text-ink underline underline-offset-4"
              onClick={() => dispatchFillIntent("Help me decide")}
            >
              Draft “Help me decide” in the composer
            </button>
          )}
        </p>
      )}
      <div ref={checksRef} className={`${width} relative`}>
        <motion.div
          layoutDependency={dock}
          layoutId={reduceMotion ? undefined : "comparison-composer"}
          initial={false}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={
            dock === "docked" ? spring.gentle : { duration: duration.short, ease: ease.out }
          }
          className="flex flex-col gap-1.5"
        >
          <AnimatePresence initial={false}>
            {showStatus && (
              <motion.p
                key="composer-status"
                id={statusId}
                role="status"
                aria-live="polite"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -2 }}
                transition={{ duration: duration.micro, ease: ease.out }}
                className={
                  voiceError || listening ? "px-1 text-footnote text-ink-subtle" : "sr-only"
                }
              >
                {displayStatus}
              </motion.p>
            )}
          </AnimatePresence>

          {activeScope && !scopeHidden && (
            <div
              ref={scopeRef}
              className="relative flex flex-wrap items-center gap-1 px-1 text-caption text-ink-muted"
            >
              <span>Comparing:</span>
              <button
                type="button"
                aria-label={`Comparing: ${activeScope.label}`}
                aria-expanded={scopeOpen}
                aria-haspopup="listbox"
                className="inline-flex min-h-11 items-center gap-1 rounded-control px-1.5 font-medium text-ink transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                onClick={() => {
                  setScopeQuery("");
                  setPaletteOpen(false);
                  setHistoryOpen(false);
                  setScopeOpen((open) => !open);
                }}
              >
                {activeScope.label}
                <CaretDown aria-hidden className="size-3.5" />
              </button>
              <button
                type="button"
                aria-label="Clear comparison scope"
                className="inline-flex min-h-11 items-center rounded-full px-2 text-ink-muted [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                onClick={() => {
                  setScopeOverride(null);
                  setScopeDismissedKey(latestUserId);
                  setScopeOpen(false);
                }}
              >
                <X aria-hidden className="size-3.5" />
              </button>
              {scopeOpen && (
                <div className="absolute bottom-full left-0 z-30 mb-1 w-64 rounded-input border border-line bg-shell p-2 shadow-rest">
                  <input
                    type="search"
                    value={scopeQuery}
                    autoFocus
                    onChange={(event) => setScopeQuery(event.target.value)}
                    placeholder="Search products"
                    aria-label="Search products to compare"
                    className="min-h-11 w-full rounded-xs bg-inset px-3 text-callout text-ink outline-none placeholder:text-ink-muted focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
                  />
                  <div
                    role="listbox"
                    aria-label="Compare another product"
                    className="mt-1 flex flex-col"
                  >
                    {visibleScopeChoices.map((choice) => (
                      <button
                        key={choice.id}
                        type="button"
                        role="option"
                        aria-selected={choice.id === activeScope.id}
                        className="min-h-11 rounded-xs px-3 text-left text-callout text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
                        onClick={() => {
                          setScopeOpen(false);
                          setScopeQuery("");
                          setScopeOverride({
                            key: latestUserId,
                            scope: { id: choice.id, label: choice.label },
                          });
                          setScopeDismissedKey(null);
                          if (!value.trim()) {
                            setReply(null);
                            setValue(choice.prompt);
                            focusField();
                          }
                        }}
                      >
                        {choice.label}
                      </button>
                    ))}
                    {visibleScopeChoices.length === 0 && (
                      <p className="px-3 py-2 text-callout text-ink-muted">No matches.</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
          {paletteOpen && (
            <div
              ref={paletteRef}
              role="dialog"
              aria-label="Command palette"
              className="rounded-input border border-line-strong bg-shell p-2 shadow-rest"
            >
              <label htmlFor="composer-palette-input" className="sr-only">
                Search commands
              </label>
              <input
                ref={paletteInputRef}
                id="composer-palette-input"
                type="search"
                autoFocus
                value={paletteQuery}
                onChange={(event) => {
                  setPaletteQuery(event.target.value);
                  setPaletteIndex(0);
                }}
                onKeyDown={(event) => {
                  if (event.key === "ArrowDown") {
                    event.preventDefault();
                    if (visiblePalette.length) {
                      setPaletteIndex((index) => (index + 1) % visiblePalette.length);
                    }
                  } else if (event.key === "ArrowUp") {
                    event.preventDefault();
                    if (visiblePalette.length) {
                      setPaletteIndex(
                        (index) => (index - 1 + visiblePalette.length) % visiblePalette.length,
                      );
                    }
                  } else if (event.key === "Enter") {
                    event.preventDefault();
                    runPaletteAction(visiblePalette[paletteIndex] ?? visiblePalette[0]);
                  } else if (event.key === "Escape") {
                    event.preventDefault();
                    event.stopPropagation();
                    setPaletteOpen(false);
                    focusField();
                  }
                }}
                placeholder="Search comparisons, saved checks or import"
                className="min-h-11 w-full rounded-xs bg-inset px-3 text-callout text-ink outline-none placeholder:text-ink-muted focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
              />
              <div
                role="listbox"
                aria-label="Commands"
                className="mt-1 flex max-h-64 flex-col overflow-y-auto"
              >
                {visiblePalette.map((action, index) => (
                  <button
                    key={action.id}
                    type="button"
                    role="option"
                    aria-selected={index === paletteIndex}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => runPaletteAction(action)}
                    className={`flex min-h-11 items-center justify-between gap-2 rounded-xs px-3 text-left text-callout ${
                      index === paletteIndex ? "bg-inset text-ink" : "text-ink-muted"
                    } [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent`}
                  >
                    <span>{action.label}</span>
                    <span className="text-caption text-ink-subtle">{action.hint}</span>
                  </button>
                ))}
                {visiblePalette.length === 0 && (
                  <p className="px-3 py-2 text-callout text-ink-muted">No matches.</p>
                )}
              </div>
              <button
                type="button"
                className="mt-1 min-h-11 w-full rounded-xs px-3 text-left text-callout text-ink-muted [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
                onClick={() => {
                  setPaletteOpen(false);
                  focusField();
                }}
              >
                Close
              </button>
            </div>
          )}
          {pasteOffer && (
            <div
              role="status"
              className="flex flex-col gap-2 rounded-input border border-line bg-inset px-3 py-2 text-callout text-ink sm:flex-row sm:items-center sm:justify-between"
            >
              <span>This looks like a quote. Import these details on this device?</span>
              <span className="flex flex-wrap items-center gap-1 sm:shrink-0">
                <button
                  type="button"
                  className="min-h-11 shrink-0 whitespace-nowrap rounded-full bg-accent-fill px-3 text-callout font-semibold text-on-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  onClick={() => {
                    const text = pasteOffer;
                    setPasteOffer(null);
                    quote.openText(text);
                    requestAnimationFrame(() => {
                      setValue((current) => (current.trim() === text.trim() ? "" : current));
                    });
                  }}
                >
                  Import these details
                </button>
                <button
                  type="button"
                  className="min-h-11 shrink-0 whitespace-nowrap rounded-control px-3 text-callout text-ink-muted [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  onClick={() => setPasteOffer(null)}
                >
                  Keep as a question
                </button>
              </span>
            </div>
          )}
          {historyOpen && promptHistory.length > 0 && (
            <div
              ref={historyRef}
              className="rounded-input border border-line bg-shell p-2 shadow-rest"
            >
              <p className="px-2 text-caption font-semibold text-ink-subtle">Recent asks</p>
              <div className="flex max-h-48 flex-col overflow-y-auto">
                {promptHistory.map((ask) => (
                  <button
                    key={ask}
                    type="button"
                    className="min-h-11 rounded-xs px-2 text-left text-callout text-ink wrap-anywhere [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
                    onClick={() => {
                      setValue(ask);
                      setHistoryOpen(false);
                      focusField();
                    }}
                  >
                    {ask}
                  </button>
                ))}
              </div>
              <div className="mt-1 flex justify-end border-t border-line/70 pt-1">
                <button
                  type="button"
                  className="min-h-11 rounded-control px-3 text-caption font-medium text-ink-muted [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  onClick={() => {
                    clearPromptHistory();
                    setPromptHistory([]);
                    setHistoryOpen(false);
                  }}
                >
                  Clear history
                </button>
              </div>
            </div>
          )}
          {dock === "inline" && (
            <label htmlFor="intent" className="sr-only">
              What are you comparing?
            </label>
          )}
          {/* Saved checks, anchored above the composer the way the empty
              state's examples sit under it: tap to fill, never to send. */}
          <AnimatePresence initial={false}>
            {checksOpen && savedChecks && (
              <motion.div
                key="saved-checks"
                role="menu"
                aria-label="Saved checks"
                onKeyDown={handleChecksKeyDown}
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{
                  opacity: 0,
                  y: reduceMotion ? 0 : -2,
                  transition: { duration: reduceMotion ? 0 : duration.exit, ease: ease.out },
                }}
                transition={spring.gentle}
                className="squircle absolute inset-x-0 bottom-full z-30 mb-2 max-h-[min(26rem,72vh)] origin-bottom overflow-y-auto overscroll-contain rounded-card border border-line-strong bg-shell p-1.5 shadow-rest"
              >
                <p className="px-3 pb-1 pt-2 text-caption font-semibold text-ink-subtle">
                  Saved checks
                </p>
                {savedChecks.length === 0 ? (
                  <div className="px-3 py-2">
                    <p className="font-semibold">Your checks, ready to rerun</p>
                    <p className="text-callout text-ink-muted">
                      Save a check to see it here and rerun it with the latest available rates.
                    </p>
                    <button
                      type="button"
                      role="menuitem"
                      className="min-h-11 text-link"
                      onClick={() => {
                        setChecksOpen(false);
                        fieldRef.current?.focus();
                      }}
                    >
                      Back to the question
                    </button>
                  </div>
                ) : (
                  <>
                    <ul className="flex flex-col">
                      {savedChecks.map((check) => {
                        const due = savedCheckDueNote(
                          check.category,
                          check.savedAt,
                          new Date(mountedAt),
                        );
                        return (
                          <li key={check.key} className="flex items-center gap-1">
                            <motion.button
                              type="button"
                              role="menuitem"
                              aria-disabled={busy || undefined}
                              aria-busy={busy || undefined}
                              onClick={() => pickSavedCheck(check)}
                              whileTap={busy ? undefined : press}
                              transition={spring.snappy}
                              className="flex min-h-13 min-w-0 flex-1 flex-col justify-center rounded-row px-3 py-2 text-left transition-colors duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset aria-disabled:pointer-events-none aria-disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
                            >
                              <span className="text-callout font-medium text-ink">
                                {check.label}
                              </span>
                              <span className="truncate text-caption tabular-nums text-ink-muted">
                                {check.detail}, {savedCheckAgeLabel(check.savedAt, mountedAt)}
                              </span>
                              {due && (
                                <span className="text-caption font-medium text-warn">{due}</span>
                              )}
                            </motion.button>
                            {onRemoveSavedCheck && (
                              <motion.button
                                type="button"
                                aria-disabled={busy || undefined}
                                aria-busy={busy || undefined}
                                onClick={() => removeSavedCheck(check)}
                                aria-label={`Remove ${check.label}`}
                                whileTap={busy ? undefined : press}
                                transition={spring.snappy}
                                className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent aria-disabled:pointer-events-none aria-disabled:opacity-60"
                              >
                                <X aria-hidden className="size-4" />
                              </motion.button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                    {onClearSavedChecks && (
                      <div className="mt-1.5 flex justify-end border-t border-line/70 px-1 pt-1.5">
                        <motion.button
                          type="button"
                          aria-disabled={busy || undefined}
                          aria-busy={busy || undefined}
                          onClick={clearSavedChecks}
                          whileTap={busy ? undefined : press}
                          transition={spring.snappy}
                          className="inline-flex min-h-11 items-center rounded-full px-3 text-footnote font-semibold text-ink-muted transition-colors duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent aria-disabled:pointer-events-none aria-disabled:opacity-60"
                        >
                          Clear all checks
                        </motion.button>
                      </div>
                    )}
                  </>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {!busy && queueAction}
          {queueWarning && (
            <p role="alert">Tab storage unavailable. Keep this page open to retain your drafts.</p>
          )}
          {queue.length > 0 && (
            <Disclosure
              label={<>{queue.length} queued, review before sending</>}
              triggerClassName="py-2 text-ink"
              className="bg-shell text-body"
              contentClassName="pb-0"
            >
              <div className="max-h-48 overflow-y-auto">
                {queue.map((q, i) => (
                  <div key={i} className="flex items-center gap-2 border-t border-line">
                    <p className="line-clamp-2 flex-1 wrap-anywhere">{q}</p>
                    <button
                      type="button"
                      className="min-h-11 text-ink"
                      disabled={!!reply}
                      onClick={() => {
                        enqueue(queue.filter((_, j) => i !== j));
                        setValue(value ? value + "\n" + q : q);
                        fieldRef.current?.focus();
                      }}
                    >
                      Add to draft
                    </button>
                    <button
                      type="button"
                      className="min-h-11 text-ink-muted"
                      onClick={() => enqueue(queue.filter((_, j) => i !== j))}
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            </Disclosure>
          )}
          <AnimatePresence initial={false}>
            {reply && (
              <motion.div
                key={reply.provider + reply.name + reply.field}
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={{ duration: duration.micro, ease: ease.out }}
                className="rounded-input bg-shell px-3 shadow-rest"
              >
                <div className="flex items-center gap-2">
                  <div id={referenceId} role="status" className="my-2 min-w-0 flex-1">
                    <p className="truncate text-callout font-medium text-ink">
                      {reply.provider}, {reply.name}
                    </p>
                    <p className="line-clamp-2 text-callout text-ink-muted">
                      {reply.field}
                      {reply.value && ", " + reply.value}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Remove reply reference"
                    className="grid size-11 shrink-0 place-items-center rounded-control text-ink transition-colors duration-micro ease-ui motion-safe:active:scale-95 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    onClick={() => {
                      setReply(null);
                      fieldRef.current?.focus();
                    }}
                  >
                    <X aria-hidden />
                  </button>
                </div>
                {!value.trim() && (
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {[
                      "Explain this simply.",
                      "How do the other options compare?",
                      "What are the questions to ask the provider?",
                    ].map((q) => (
                      <button
                        type="button"
                        key={q}
                        className="min-h-11 shrink-0 rounded-control px-2.5 text-callout font-medium text-ink transition-colors duration-micro ease-ui motion-safe:active:scale-[0.98] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                        onClick={() => {
                          setValue(q);
                          fieldRef.current?.focus();
                        }}
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
          {dock === "docked" && draftTools}
          {restoredDraft && value === restoredDraft && !busy && (
            <motion.div
              key="restored-draft"
              role="status"
              data-draft-restored=""
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{
                opacity: 0,
                y: reduceMotion ? 0 : 4,
                transition: { duration: reduceMotion ? 0 : duration.exit, ease: ease.out },
              }}
              transition={{ duration: duration.micro, ease: ease.out }}
              className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-input border border-line bg-inset px-3 py-1.5 text-footnote text-ink"
            >
              <span className="min-w-0 text-pretty">
                Draft restored from this tab. It was not sent.
              </span>
              <button
                type="button"
                className="inline-flex min-h-11 items-center rounded-control px-2.5 text-callout font-medium text-ink transition-colors duration-micro ease-ui motion-safe:active:scale-[0.98] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-shell focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                onClick={() => {
                  setValue("");
                  setRestoredDraft(null);
                  try {
                    window.sessionStorage.removeItem(COMPOSER_DRAFT_KEY);
                  } catch {
                    // The saved-value effect clears it again on the next render.
                  }
                  focusField();
                }}
              >
                Clear draft
              </button>
            </motion.div>
          )}
          <Sheet
            open={studio && !live}
            snap="full"
            compactHeader
            title="Voice comparison"
            returnFocus={() => optionsRef.current ?? fieldRef.current}
            onClose={() => {
              endCapture();
              setStudio(false);
              setVoiceError("");
            }}
            footer={
              <div className="voice-actions">
                {voiceSupported && (
                  <button
                    type="button"
                    aria-disabled={capture === "finishing" || undefined}
                    aria-busy={capture === "finishing" || undefined}
                    onClick={toggleVoice}
                    aria-pressed={listening}
                    className="flex min-h-14 items-center justify-center gap-2 rounded-full bg-accent-fill px-5 font-semibold text-on-accent aria-disabled:pointer-events-none aria-disabled:opacity-60"
                  >
                    {listening ? (
                      <Stop weight="fill" aria-hidden />
                    ) : (
                      <Microphone weight="fill" aria-hidden />
                    )}
                    {listening ? "Stop listening" : "Start listening"}
                  </button>
                )}
                <button
                  type="button"
                  disabled={listening || !canSend}
                  onClick={() => submit(value)}
                  className="flex min-h-14 items-center justify-center gap-2 rounded-full bg-inset px-5 font-semibold text-ink disabled:text-ink-muted"
                >
                  Send <ArrowUp aria-hidden weight="bold" />
                </button>
              </div>
            }
          >
            {studio && !live && (
              <div className="voice-room">
                {liveAvailable && !listening && (
                  <button
                    type="button"
                    className="flex min-h-14 items-center justify-center gap-2 rounded-full bg-inset px-5 font-semibold"
                    onClick={() => {
                      endCapture();
                      voiceSession?.interrupt();
                      setStudio(false);
                      setLive(true);
                    }}
                  >
                    <Waveform aria-hidden weight="bold" />
                    Live conversation
                  </button>
                )}
                <VoiceBloom phase={capture} />
                <h2 role="status" className="text-balance text-center text-title-2 font-semibold">
                  {voiceError ||
                    (capture === "opening"
                      ? "Opening microphone…"
                      : capture === "listening"
                        ? "Listening…"
                        : capture === "finishing"
                          ? "Finishing dictation…"
                          : value
                            ? "Review your question"
                            : "What would you like to compare?")}
                </h2>
                <textarea
                  aria-label="Voice draft"
                  value={value}
                  readOnly={listening}
                  onChange={(event) => {
                    setPickerActive(null);
                    setValue(event.target.value);
                  }}
                  placeholder="Your words will appear here"
                  rows={3}
                  className="w-full resize-none rounded-input bg-inset p-4 text-body text-ink placeholder:text-ink-muted"
                />
                {preview && (
                  <p className="wrap-anywhere text-ink-muted">Hearing… {preview.slice(-140)}</p>
                )}
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Select
                    label="Dictation language"
                    disabled={listening}
                    value={voiceLang}
                    onChange={setVoiceLang}
                    options={[
                      { value: "en-ZA", label: "SA English" },
                      { value: "af-ZA", label: "Afrikaans" },
                      { value: "zu-ZA", label: "isiZulu" },
                      { value: "xh-ZA", label: "isiXhosa" },
                    ]}
                  />
                  {voiceSession && !listening && <VoiceSettings />}
                </div>
                <p className="text-center text-callout text-ink-muted">
                  Your browser may send audio to its speech service. Review your words before
                  sending.
                </p>
              </div>
            )}
          </Sheet>
          {BET_VOICE &&
            voiceSupported &&
            (voiceOpen || listening || voiceSession?.conversation) &&
            !studio &&
            !busy && (
              <div className="flex flex-wrap items-center gap-x-3 text-body text-ink">
                <button
                  type="button"
                  onClick={toggleVoice}
                  aria-label={listening ? "Stop voice input" : "Start voice input"}
                  aria-pressed={listening}
                  aria-disabled={capture === "finishing" || undefined}
                  aria-busy={capture === "finishing" || undefined}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xs px-2 font-medium text-ink hover:bg-muted aria-pressed:bg-accent-fill aria-pressed:text-on-accent aria-disabled:pointer-events-none aria-disabled:opacity-60"
                >
                  {listening ? "Stop" : "Speak"}
                </button>
                <Select
                  label="Voice input language"
                  className="w-40"
                  disabled={listening}
                  value={voiceLang}
                  onChange={setVoiceLang}
                  options={[
                    { value: "en-ZA", label: "SA English" },
                    { value: "af-ZA", label: "Afrikaans" },
                    { value: "zu-ZA", label: "isiZulu" },
                    { value: "xh-ZA", label: "isiXhosa" },
                  ]}
                />
                {voiceSession && (
                  <label className="flex min-h-11 items-center gap-2">
                    <Checkbox
                      checked={voiceSession.conversation}
                      onCheckedChange={voiceSession.changeMode}
                    />
                    Voice mode
                  </label>
                )}
                {voiceSession && <VoiceSettings />}
                <p className="basis-full text-ink-subtle">
                  Your browser may send audio to its speech service. Review before sending.
                  {voiceSession && " Voice mode reads replies and listens for your next question."}
                </p>
              </div>
            )}
          {live && (
            <LiveVoice
              history={history}
              halted={halted}
              onSave={onVoiceMessages}
              onSnapshot={onLiveSnapshot}
              onEnd={(close) => {
                setLive(false);
                setStudio(!close);
                onLiveSnapshot?.(null);
                requestAnimationFrame(() => (optionsRef.current ?? fieldRef.current)?.focus());
              }}
            />
          )}
          <form
            data-listening={listening || undefined}

            data-can-send={canSend || undefined}
            onSubmit={handleForm}
            data-comparing={busy || undefined}
            className={live ? "hidden" : formClassName}
          >
            {dock === "docked" && (
              <label htmlFor="intent" className="sr-only">
                Ask a follow-up
              </label>
            )}

            {!busy && (
              <motion.button
                type="button"
                aria-label="Review a quote on this device"
                title="Review a quote on this device"
                whileTap={reduceMotion ? undefined : press}
                transition={spring.snappy}
                className="relative grid size-11 shrink-0 place-items-center rounded-full text-ink-muted transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                onClick={() => quote.open()}
              >
                <Paperclip aria-hidden className="size-5" />
                {Object.keys(quote.values).length > 0 && (
                  <span className="absolute top-1 right-1 size-2 rounded-full bg-verify" />
                )}
              </motion.button>
            )}
            {/* Stop sits at the leading edge while a run is in flight, never
                in the Send button's trailing slot: an impatient second tap
                where Send just was must not halt the run it started. */}
            <AnimatePresence initial={false}>
              {busy && onStop && (
                <Tooltip key="stop-btn" label="Stop. A partial answer can't be shortlisted">
                  <motion.button
                    type="button"
                    onClick={onStop}
                    aria-label="Stop this comparison"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, transition: { duration: 0 } }}
                    whileTap={reduceMotion ? undefined : press}
                    transition={spring.snappy}
                    className="inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-full bg-accent-fill text-on-accent max-sm:px-4 transition-opacity duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    <Stop aria-hidden className="size-3.5" weight="fill" />
                    <span className="font-medium sm:hidden">Stop</span>
                  </motion.button>
                </Tooltip>
              )}
            </AnimatePresence>
            {busy && queueAction}
            <div className="intent-content relative flex min-w-0 flex-1 items-center gap-1">
              <div className="relative min-w-0 flex-1">
                <textarea
                  data-composer-field=""
                  ref={fieldRef}
                  id="intent"
                  rows={1}
                  value={value}
                  onChange={(event) => {
                    setPickerActive(null);
                    setValue(event.target.value);
                  }}
                  onKeyDown={handleKeyDown}
                  onFocus={handleFocus}
                  onPaste={(event) => {
                    if (event.clipboardData.files.length) return;
                    const text = event.clipboardData.getData("text/plain");
                    if (text && looksLikeQuoteText(text)) setPasteOffer(text);
                    else setPasteOffer(null);
                  }}
                  role={choosing ? "combobox" : undefined}
                  aria-expanded={choosing ? true : undefined}
                  aria-controls={choosing ? pickerListId : undefined}
                  aria-autocomplete={choosing ? "list" : undefined}
                  aria-haspopup={choosing ? "listbox" : undefined}
                  aria-activedescendant={choosing ? activePickerDomId : undefined}
                  aria-keyshortcuts={hasExtras && !busy ? "Enter Alt+ArrowUp" : "Enter"}
                  aria-describedby={
                    [reply && referenceId, showStatus && statusId].filter(Boolean).join(" ") ||
                    undefined
                  }
                  lang={language}
                  placeholder={
                    language === "en-ZA" ? placeholder : dock === "inline" ? words[1] : words[2]
                  }
                  autoComplete="off"
                  enterKeyHint={busy ? "enter" : "send"}
                  className={`${fieldClassName} w-full`}
                />
              </div>
            </div>

            {!busy && hasExtras && (
              <motion.button
                type="button"
                ref={optionsRef}
                aria-label="Composer options"
                title="Composer options (Alt + ↑)"
                aria-expanded={extrasOpen}
                aria-controls={extrasOpen ? extrasId : undefined}
                whileTap={reduceMotion ? undefined : press}
                transition={spring.snappy}
                className="grid size-11 shrink-0 place-items-center rounded-full text-ink-muted transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink aria-expanded:bg-inset aria-expanded:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                onClick={() => {
                  if (extrasOpen) setChecksOpen(false);
                  setExtrasOpen(!extrasOpen);
                }}
              >
                <Plus aria-hidden className="options-icon size-5" weight="bold" />
              </motion.button>
            )}
            {savedChecks && savedChecks.length > 0 && !busy && (
              <Tooltip label="Saved checks">
                <motion.button
                  ref={bookmarkRef}
                  type="button"
                  onClick={() => {
                    setExtrasOpen(false);
                    setChecksOpen((open) => !open);
                  }}
                  aria-label="Saved checks"
                  aria-expanded={checksOpen}
                  aria-haspopup="menu"
                  whileTap={reduceMotion ? undefined : press}
                  transition={spring.snappy}
                  className="composer-bookmark grid size-11 shrink-0 place-items-center rounded-full text-ink-muted transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink aria-expanded:bg-inset aria-expanded:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <BookmarkSimple
                    aria-hidden
                    className="size-5"
                    weight={checksOpen ? "fill" : "regular"}
                  />
                </motion.button>
              </Tooltip>
            )}
            {BET_VOICE && voiceSupported && !busy && (
              <div className="composer-dictation relative ms-auto shrink-0">
                {listening && !studio && (
                  <motion.div
                    key="dictate-transcript-popover"
                    data-transcript-popover=""
                    initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={spring.snappy}
                    className="pointer-events-none absolute right-0 bottom-full z-40 mb-3 w-[min(19.5rem,calc(100vw-6.5rem))] origin-bottom-right rounded-2xl border border-line/70 bg-shell/95 px-4 py-3 text-left shadow-overlay backdrop-blur-md"
                  >
                    <div className="flex items-center gap-2 text-caption font-medium text-ink-muted">
                      <span
                        aria-hidden
                        className="dictate-wave dictate-wave--mini"
                        data-phase={capture}
                      >
                        <span />
                        <span />
                        <span />
                      </span>
                      <DictationVisualizer
                        active={listening && !studio}
                        phase={
                          capture === "listening"
                            ? "listening"
                            : capture === "finishing"
                              ? "finishing"
                              : "opening"
                        }
                      />
                      <span className="ms-auto">
                        {capture === "opening"
                          ? "Starting…"
                          : capture === "finishing"
                            ? "Finishing…"
                            : "Listening"}
                      </span>
                    </div>
                    <p className="mt-1.5 text-body text-ink wrap-anywhere" dir="auto">
                      {preview && capture !== "finishing" ? (
                        <>
                          <span className="sr-only">Hearing… </span>
                          {preview.length > 150 ? "…" + preview.slice(-150) : preview}
                        </>
                      ) : (
                        <span className="text-ink-subtle">Speak your question…</span>
                      )}
                    </p>
                    <span
                      aria-hidden
                      className="absolute right-[17px] -bottom-[5px] size-2.5 rotate-45 border-r border-b border-line/70 bg-shell/95"
                    />
                  </motion.div>
                )}
                <Tooltip label={listening ? "Stop voice dictation" : "Dictate with voice"}>
                  <motion.button
                    type="button"
                    data-dictate-btn=""
                    aria-disabled={capture === "finishing" || undefined}
                    aria-busy={capture === "finishing" || undefined}
                    aria-label={listening ? "Stop voice dictation" : "Dictate with voice"}
                    title={listening ? "Stop voice dictation" : "Dictate with voice"}
                    aria-pressed={listening}
                    whileTap={capture === "finishing" || reduceMotion ? undefined : press}
                    transition={spring.snappy}
                    className={`composer-mic relative grid size-11 shrink-0 place-items-center rounded-full transition-colors duration-micro ease-ui focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent aria-disabled:pointer-events-none aria-disabled:opacity-60 ${
                      listening
                        ? "bg-warn text-on-warn"
                        : "text-ink-muted [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink"
                    }`}
                    onClick={() => {
                      setExtrasOpen(false);
                      toggleVoice();
                    }}
                  >
                    <IconSwap
                      active={listening}
                      instant={reduceMotion}
                      on={<Stop aria-hidden weight="fill" className="size-5" />}
                      off={<Microphone aria-hidden className="size-5" weight="regular" />}
                    />
                  </motion.button>
                </Tooltip>
              </div>
            )}
            <AnimatePresence initial={false}>
              {busy && onStop ? null : (
                // The motion wrapper is the AnimatePresence child: exits do
                // not reliably track through Tooltip's cloned trigger.
                <motion.span
                  key="send"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ duration: duration.micro, ease: ease.out }}
                  className="ms-auto inline-flex shrink-0"
                >
                  <Tooltip label="Send and compare">
                    <motion.button
                      type="submit"
                      disabled={!canSend}
                      aria-label="Send and compare"
                      whileTap={canSend && !reduceMotion ? press : undefined}
                      transition={spring.snappy}
                      className={`group/send inline-flex shrink-0 items-center justify-center rounded-full transition-[background-color,color] duration-micro ease-strong-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${dock === "inline" ? "size-12" : "size-11"} ${
                        canSend
                          ? "bg-accent-fill text-on-accent [@media(hover:hover)_and_(pointer:fine)]:hover:bg-accent-deep"
                          : "bg-muted text-ink-subtle"
                      }`}
                    >
                      <ArrowUp
                        aria-hidden
                        className={`motion-safe:transition-transform motion-safe:duration-micro motion-safe:ease-ui [@media(hover:hover)_and_(pointer:fine)]:group-enabled/send:group-hover/send:-translate-y-0.5 ${dock === "inline" ? "size-6" : "size-5"}`}
                        weight="bold"
                      />
                    </motion.button>
                  </Tooltip>
                </motion.span>
              )}
            </AnimatePresence>
          </form>
          {!busy && !value && !reply && online && contextualAsks.length > 0 && (
            <div
              role="group"
              aria-label="Suggested follow-ups"
              className="flex flex-wrap gap-1.5 px-1"
            >
              {contextualAsks.map((ask) => (
                <button
                  key={ask}
                  type="button"
                  className="min-h-11 rounded-control border border-line bg-shell px-3 text-callout font-medium text-ink transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  onClick={() => {
                    setValue(ask);
                    focusField();
                  }}
                >
                  {ask}
                </button>
              ))}
            </div>
          )}
          {dock === "inline" && draftTools}
          <AnimatePresence initial={false}>
            {extrasOpen && !busy && hasExtras && (
              <motion.div
                key="composer-options-drawer"
                id={extrasId}
                role="group"
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.99 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={
                  reduceMotion
                    ? { opacity: 0, transition: { duration: 0 } }
                    : {
                        opacity: 0,
                        y: 2,
                        scale: 0.99,
                        transition: { duration: duration.exit, ease: ease.out },
                      }
                }
                transition={{ duration: duration.micro, ease: ease.out }}
                className="composer-options flex origin-top-left flex-wrap items-center gap-x-1 rounded-input border border-line bg-shell p-1 shadow-rest"
                aria-label="Composer options"
              >
                {BET_VOICE && (voiceSupported || liveAvailable) && !busy && (
                  <Tooltip label="Open voice comparison">
                    <button
                      type="button"
                      ref={studioOpener}
                      aria-label="Open voice comparison"
                      aria-haspopup="dialog"
                      onClick={() => {
                        voiceSession?.interrupt();
                        setExtrasOpen(false);
                        setVoiceOpen(false);
                        setVoiceError("");
                        if (!!history?.length && liveAvailable) {
                          setStudio(false);
                          setLive(true);
                        } else {
                          setLive(false);
                          setStudio(true);
                        }
                      }}
                      className="inline-flex min-h-11 items-center gap-2 px-3 text-body"
                    >
                      <Waveform aria-hidden className="size-5" /> Voice conversation
                    </button>
                  </Tooltip>
                )}
                {BET_VOICE && voiceSupported && (
                  <button
                    type="button"
                    aria-label="Voice input options"
                    aria-expanded={!!(voiceOpen || listening || voiceSession?.conversation)}
                    className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-control px-3 text-body text-ink transition-[background-color,color] duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted aria-expanded:bg-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    onClick={() => {
                      setExtrasOpen(false);
                      if (voiceOpen || listening || voiceSession?.conversation) {
                        endCapture();
                        voiceSession?.changeMode(false);
                        setVoiceOpen(false);
                        setVoiceError("");
                      } else setVoiceOpen(true);
                    }}
                  >
                    <Microphone
                      aria-hidden
                      className="size-5"
                      weight={listening || voiceOpen ? "fill" : "regular"}
                    />
                    <span aria-hidden>Voice input</span>
                  </button>
                )}

                {BET_PHOTO && (
                  <label className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xs text-ink transition-[background-color,color] duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent">
                    <span className="sr-only">Add a photo of your current cover</span>
                    <Camera aria-hidden className="size-5" />
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      aria-label="Add a photo of your current cover"
                      className="sr-only"
                      onChange={(event) => {
                        handlePhotoSelect(event.target.files?.[0] ?? null);
                        event.target.value = "";
                      }}
                    />
                  </label>
                )}

                {whatIfAvailable && onWhatIf && (
                  <Tooltip label="Adjust details. Recomputes on this device; nothing is sent">
                    <motion.button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        onWhatIf();
                      }}
                      aria-label="Open adjust details controls"
                      whileTap={press}
                      transition={spring.snappy}
                      className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-control px-3 text-body text-ink transition-[background-color,color] duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    >
                      <SlidersHorizontal aria-hidden className="size-5" />
                      <span aria-hidden>Adjust details</span>
                    </motion.button>
                  </Tooltip>
                )}

                {history && !reply && !busy && !value && (
                  <div
                    className="flex flex-wrap gap-x-2 px-2 text-body text-ink-muted"
                    onMouseDown={(e) => {
                      if (e.target instanceof HTMLButtonElement) e.preventDefault();
                    }}
                  >
                    <button
                      type="button"
                      className="min-h-11 min-w-11"
                      title="Insert / for tools"
                      onClick={() => {
                        setExtrasOpen(false);
                        setValue("/");
                        focusField();
                      }}
                    >
                      Tools{" "}
                      <kbd className="ml-0.5 hidden font-sans text-caption text-ink-subtle sm:inline">
                        /
                      </kbd>
                    </button>
                    <button
                      type="button"
                      className="min-h-11 min-w-11"
                      title="Insert @ for an offer"
                      onClick={() => {
                        setExtrasOpen(false);
                        setValue("@");
                        focusField();
                      }}
                    >
                      Offer{" "}
                      <kbd className="ml-0.5 hidden font-sans text-caption text-ink-subtle sm:inline">
                        @
                      </kbd>
                    </button>
                    <button
                      type="button"
                      className="min-h-11 min-w-11"
                      title="Open the command palette"
                      onClick={() => {
                        setExtrasOpen(false);
                        setHistoryOpen(false);
                        setScopeOpen(false);
                        setPaletteQuery("");
                        setPaletteIndex(0);
                        setPaletteOpen(true);
                      }}
                    >
                      Commands{" "}
                      <kbd className="ml-0.5 hidden font-sans text-caption text-ink-subtle sm:inline">
                        Ctrl K
                      </kbd>
                    </button>
                    {history && promptHistory.length > 0 && (
                      <button
                        type="button"
                        className="inline-flex min-h-11 min-w-11 items-center gap-1"
                        onClick={() => {
                          setExtrasOpen(false);
                          setPaletteOpen(false);
                          setScopeOpen(false);
                          setHistoryOpen(true);
                        }}
                      >
                        <ClockCounterClockwise aria-hidden className="size-4" /> Recent asks
                      </button>
                    )}
                    {chatId && (
                      <WorkingArea
                        key={history.at(-1)?.id}
                        chatId={chatId}
                        history={history}
                        halted={halted}
                        fill={(v) => {
                          setExtrasOpen(false);
                          setValue(v);
                          focusField();
                        }}
                      />
                    )}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {chatId && history && (
            <BudgetFeedback
              key={history.at(-1)?.id}
              chatId={chatId}
              history={history}
              halted={halted}
            />
          )}

          {BET_PHOTO && photoOpen && (
            <div className="flex flex-col gap-2 rounded-input border border-line-strong bg-shell p-3 shadow-rest">
              <p className="text-field text-ink">Nothing was uploaded.</p>
              <span className="text-field font-medium text-ink">Current cover in the photo</span>
              <Select
                label="Current cover in the photo"
                value={photoChoice}
                onChange={setPhotoChoice}
                options={[
                  ...MEDICAL_PLANS.map((plan) => ({
                    value: plan.id,
                    label: `${plan.scheme} ${plan.plan}`,
                  })),
                  { value: PHOTO_NOT_IN_TABLES, label: "Not in these tables" },
                ]}
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={confirmPhotoChoice}
                  className="inline-flex min-h-11 items-center justify-center rounded-control bg-accent-fill px-4 text-field font-medium text-on-accent transition-[background-color] duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:bg-accent-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  Fill the composer with this cover
                </button>
                <button
                  type="button"
                  onClick={() => setPhotoOpen(false)}
                  className="inline-flex min-h-11 items-center justify-center rounded-control px-3 text-field text-ink transition-[background-color] duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
