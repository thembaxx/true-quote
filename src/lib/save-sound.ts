// A page-local preference. Silence is the default on every fresh visit.
let enabled = false;
export const soundEnabled = () => enabled;
export function setSoundEnabled(next: boolean) {
  enabled = next;
}

export function playSaveSound() {
  if (!enabled || typeof AudioContext === "undefined") return;
  try {
    const context = new AudioContext();
    const note = context.createOscillator();
    const gain = context.createGain();
    const now = context.currentTime;
    note.frequency.setValueAtTime(660, now);
    note.frequency.setValueAtTime(990, now + 0.085);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    gain.gain.linearRampToValueAtTime(0.037, now + 0.095);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
    note.connect(gain).connect(context.destination);
    note.onended = () => {
      void context.close().catch(() => {});
    };
    note.start();
    note.stop(now + 0.36);
  } catch {
    // Audio may be blocked. The visual confirmation still works.
  }
}
