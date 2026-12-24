import { SETTINGS_STORAGE_KEY, type SettingsPrefs } from "@/lib/settings";

/**
 * Quiet opt-in vibration feedback for supported phones. Reads stored prefs
 * directly so event handlers never need extra React context wiring. Disabled
 * by default and whenever reduced motion is enabled in-app or by the OS.
 */
export function triggerHaptic(kind: "tick" | "confirm" = "tick"): void {
  if (typeof window === "undefined" || typeof navigator === "undefined") return;
  if (typeof navigator.vibrate !== "function") return;
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return;
    const prefs = JSON.parse(raw) as Partial<SettingsPrefs>;
    if (!prefs.haptics || prefs.reducedMotion) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;
    navigator.vibrate(kind === "confirm" ? [8, 40, 12] : 8);
  } catch {
    // Vibration can be blocked in iframes or private contexts.
  }
}
