"use client";
import { deskCopy } from "@/lib/desk-language";
import { useSyncExternalStore } from "react";
import { dispatchFillIntent } from "@/lib/refine-event";
const languages = {
  "en-ZA": [
    "English",
    "What would you like to compare?",
    "Ask a follow-up",
    "Monthly payment",
    "Total cost",
    "Compare medical aid",
    "Compare car insurance",
    "Compare personal loans",
  ],
  "af-ZA": [
    "Afrikaans",
    "Wat wil jy vergelyk?",
    "Vra ’n opvolgvraag",
    "Maandelikse betaling",
    "Totale koste",
    "Vergelyk mediese fondse",
    "Vergelyk motorversekering",
    "Vergelyk persoonlike lenings",
  ],
  "zu-ZA": [
    "isiZulu",
    "Ufuna ukuqhathanisa ini?",
    "Buza omunye umbuzo",
    "Inkokhelo yanyanga zonke",
    "Izindleko eziphelele",
    "Qhathanisa izinhlelo zosizo lwezokwelapha",
    "Qhathanisa umshwalense wemoto",
    "Qhathanisa imalimboleko yomuntu siqu",
  ],
  "xh-ZA": [
    "isiXhosa",
    "Ufuna ukuthelekisa ntoni?",
    "Buza omnye umbuzo",
    "Intlawulo yenyanga",
    "Iindleko zizonke",
    "Thelekisa izikimu zoncedo lwezonyango",
    "Thelekisa i-inshorensi yemoto",
    "Thelekisa imali-mboleko yomntu ngamnye",
  ],
};
const event = "truequote:reading";
const listen = (cb: () => void) => {
  window.addEventListener(event, cb);
  return () => window.removeEventListener(event, cb);
};
let fallback = "";
function readStored(): string | null {
  try {
    const local = localStorage.getItem(event);
    if (local !== null) return local;
  } catch {
    /* Storage may be unavailable or blocked. */
  }
  try {
    return sessionStorage.getItem(event);
  } catch {
    return null;
  }
}
function snapshot() {
  return readStored() ?? fallback;
}
function writeStored(value: string) {
  fallback = value;
  try {
    localStorage.setItem(event, value);
    return;
  } catch {
    /* Fall back to the tab when the browser refuses local storage. */
  }
  try {
    sessionStorage.setItem(event, value);
  } catch {
    /* In memory only. */
  }
}
export function useReading() {
  const raw = useSyncExternalStore(listen, snapshot, () => "");
  const [code, mode, size, contrast] = raw.split("/");
  const language = Object.hasOwn(languages, code) ? (code as keyof typeof languages) : "en-ZA";
  return {
    language,
    copy: deskCopy[language],
    large: size === "large",
    contrast: contrast === "high",
    words: languages[language],
    lite: mode === "lite",
    change: (lang: string, lite: boolean, large = size === "large", high = contrast === "high") => {
      writeStored(
        lang +
          "/" +
          (lite ? "lite" : "full") +
          "/" +
          (large ? "large" : "normal") +
          "/" +
          (high ? "high" : "normal"),
      );
      window.dispatchEvent(new Event(event));
    },
  };
}
export function ReadingPreferences() {
  const { language, words, lite, change, large, contrast } = useReading();
  return (
    <section aria-labelledby="menu-reading" className="flex flex-col gap-3">
      <div>
        <h3 id="menu-reading" className="font-sans text-title-3 font-bold text-ink">
          Reading &amp; language
        </h3>
        <p className="mt-1 text-footnote text-ink-muted">
          Saved in this browser only. Verified terms and explanations stay in English.
        </p>
      </div>
      <div className="flex flex-col divide-y divide-line overflow-hidden rounded-row bg-inset">
        <label className="flex min-h-14 flex-wrap items-center justify-between gap-3 px-4 py-3">
          <span className="inline-flex items-center gap-2 text-callout font-medium text-ink">
            Writing language
            <span className="rounded-full bg-shell px-2 py-0.5 text-caption font-normal text-ink-muted">
              This browser
            </span>
          </span>
          <select
            className="min-h-11 min-w-32 rounded-input border border-line-strong bg-shell px-2.5 text-callout text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            value={language}
            onChange={(e) => change(e.target.value, lite)}
          >
            {Object.entries(languages).map(([code, labels]) => (
              <option key={code} value={code}>
                {labels[0]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-h-14 cursor-pointer items-center gap-3 px-4 py-3">
          <input
            className="size-5 shrink-0 accent-accent"
            type="checkbox"
            checked={large}
            onChange={(e) => change(language, lite, e.target.checked)}
          />
          <span className="flex-1 text-callout font-medium text-ink">Larger text</span>
        </label>
        <label className="flex min-h-14 cursor-pointer items-center gap-3 px-4 py-3">
          <input
            className="size-5 shrink-0 accent-accent"
            type="checkbox"
            checked={contrast}
            onChange={(e) => change(language, lite, large, e.target.checked)}
          />
          <span className="flex-1 text-callout font-medium text-ink">Stronger contrast</span>
        </label>
        <label className="flex min-h-14 cursor-pointer items-center gap-3 px-4 py-3">
          <input
            className="size-5 shrink-0 accent-accent"
            type="checkbox"
            checked={lite}
            onChange={(e) => change(language, e.target.checked)}
          />
          <span className="flex-1 text-callout font-medium text-ink">
            Save data and reduce motion
          </span>
        </label>
      </div>
      <p className="text-footnote text-ink-muted">
        Changes writing prompts, shortcuts and key comparison controls. Use text-first comparisons
        and ask before downloading the scan reader. PDF text extraction still loads a PDF reader.
      </p>
      {language !== "en-ZA" && (
        <div
          lang={language}
          className="rounded-row border border-line bg-shell/60 px-4 py-3 text-footnote text-ink-muted"
        >
          <p>{words[3]} · Monthly payment</p>
          <p>{words[4]} · Total cost</p>
        </div>
      )}
    </section>
  );
}
export function LanguageStarters() {
  const { words, language } = useReading();
  if (language === "en-ZA") return null;
  return (
    <div className="flex flex-wrap gap-2" lang={language}>
      {words.slice(5).map((word) => (
        <button
          type="button"
          key={word}
          className="min-h-11 rounded-control bg-inset px-3 text-body text-accent"
          onClick={() => dispatchFillIntent(word)}
        >
          {word}
        </button>
      ))}
    </div>
  );
}
