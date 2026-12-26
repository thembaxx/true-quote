import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import type { Profile } from "@/lib/profile";
import type { OnboardingCalibration, OnboardingMetricEvent } from "@/lib/onboarding";
import {
  calibrationToSearchParams,
  onboardingPrompt,
  parseOnboardingParams,
  readStoredOnboarding,
  recordOnboardingMetric,
  writeStoredOnboarding,
} from "@/lib/onboarding";
import { ONBOARDING_DRAFT_KEY } from "@/lib/onboarding";

export interface UseOnboardingProps {
  chatId: string | null;
  initialMessagesLength: number;
  status: string;
  setProfile: Dispatch<SetStateAction<Profile>>;
  dispatchRefineQuery: (text: string) => void;
  dispatchFillIntent: (text: string) => void;
}

export interface UseOnboardingReturn {
  onboardingOpen: boolean;
  onboardingMode: "first" | "replay";
  onboardingInitial: OnboardingCalibration | null;
  onboardingNonce: number;
  onMetric: (event: OnboardingMetricEvent) => void;
  completeOnboarding: (calibration: OnboardingCalibration) => void;
  dismissOnboarding: () => void;
  replayOnboarding: () => void;
  setOnboardingOpen: (open: boolean) => void;
  setOnboardingMode: (mode: "first" | "replay") => void;
  setOnboardingInitial: (calibration: OnboardingCalibration | null) => void;
  setOnboardingNonce: (nonce: number) => void;
}

/**
 * Zero-signup onboarding calibration: the three-step opening setup that dials
 * in a first comparison without asking for anything identifying. The saved
 * calibration lives on this device only (localStorage), and completing the
 * flow also writes it to the URL so a setup can be shared or restored from a
 * link. URL params win over the stored copy on load.
 */
export function useOnboarding({
  chatId,
  initialMessagesLength,
  status,
  setProfile,
  dispatchRefineQuery,
  dispatchFillIntent,
}: UseOnboardingProps): UseOnboardingReturn {
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [onboardingMode, setOnboardingMode] = useState<"first" | "replay">("first");
  const [onboardingInitial, setOnboardingInitial] = useState<OnboardingCalibration | null>(null);
  const [onboardingNonce, setOnboardingNonce] = useState(0);
  const onboardingDecided = useRef(false);

  // Local funnel counters only: counts, never answers, never leaves the device.
  const recordMetric = useCallback((event: OnboardingMetricEvent) => {
    try {
      recordOnboardingMetric(window.localStorage, event);
    } catch {
      // A refused store only costs the counter for this visit.
    }
  }, []);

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
  }, [chatId, initialMessagesLength]);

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
          `/app?${calibrationToSearchParams(calibration).toString()}`,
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
    [recordMetric, status, setProfile, dispatchFillIntent, dispatchRefineQuery],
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
  }, [recordMetric, onboardingInitial, onboardingMode]);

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

  return {
    onboardingOpen,
    onboardingMode,
    onboardingInitial,
    onboardingNonce,
    onMetric: recordMetric,
    completeOnboarding,
    dismissOnboarding,
    replayOnboarding,
    setOnboardingOpen,
    setOnboardingMode,
    setOnboardingInitial,
    setOnboardingNonce,
  };
}
