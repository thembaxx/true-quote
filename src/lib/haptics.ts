import { getPrefsSnapshot } from "@/lib/settings";

let audio: AudioContext | undefined;
let nextTick = 0;

function playCue(confirm: boolean) {
  if (typeof AudioContext === "undefined") return;
  if (!audio || audio.state === "closed") audio = new AudioContext();
  if (audio.state === "suspended") void audio.resume().catch(() => {});
  const now = audio.currentTime;
  // Scrubbing across a chart can generate several selections per frame.
  if (!confirm && now < nextTick) return;
  nextTick = now + 0.09;
  const tone = audio.createOscillator();
  const volume = audio.createGain();
  const end = now + (confirm ? 0.18 : 0.055);
  tone.frequency.setValueAtTime(confirm ? 540 : 800, now);
  tone.frequency.exponentialRampToValueAtTime(confirm ? 810 : 410, now + 0.04);
  volume.gain.setValueAtTime(0, now);
  volume.gain.linearRampToValueAtTime(0.045, now + 0.004);
  volume.gain.exponentialRampToValueAtTime(0.0001, end);
  tone.connect(volume).connect(audio.destination);
  tone.start(now);
  tone.stop(end);
}

/**
 * Quiet opt-in vibration feedback for supported phones. Reads stored prefs
 * directly so event handlers never need extra React context wiring. Disabled
 * by default and whenever reduced motion is enabled in-app or by the OS.
 */
export function triggerHaptic(kind: "tick" | "confirm" = "tick"): void {
  if (typeof window === "undefined" || typeof navigator === "undefined") return;
  const prefs = getPrefsSnapshot();
  if (prefs.sounds) {
    try {
      playCue(kind === "confirm");
    } catch {
      // Audio may be blocked independently of vibration.
    }
  }
  if (!prefs.haptics || prefs.reducedMotion || typeof navigator.vibrate !== "function") return;
  try {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;
    navigator.vibrate(kind === "confirm" ? [8, 40, 12] : 8);
  } catch {
    // Vibration can be blocked in iframes or private contexts.
  }
}
