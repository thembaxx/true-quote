"use client";
import { deskCopy } from "@/lib/desk-language";
import { useSyncExternalStore } from "react";
import { dispatchFillIntent } from "@/lib/refine-event";
import { Select } from "./ui/Select";
import { Checkbox } from "./ui/Checkbox";
import { FieldHint } from "./ui/FieldHint";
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
  const { language, lite, change, large, contrast } = useReading();
  return (
    <section aria-labelledby="menu-reading" className="flex flex-col gap-3">
      <div>
        <h3
          id="menu-reading"
          className="flex items-center gap-1 font-sans text-title-3 font-semibold text-ink"
        >
          Reading &amp; language
          <FieldHint
            label="Reading and language"
            text="Saved in this browser only. Verified terms and explanations stay in English."
          />
        </h3>
      </div>
      <div className="divide-y divide-line">
        <label className="flex min-h-14 flex-wrap items-center justify-between gap-3 py-3">
          <span className="text-callout font-medium text-ink">Writing language</span>
          <Select
            label="Writing language"
            className="min-w-32"
            value={language}
            onChange={(value) => change(value, lite)}
            options={Object.entries(languages).map(([code, labels]) => ({
              value: code,
              label: labels[0],
            }))}
          />
        </label>
        <label className="flex min-h-14 cursor-pointer items-center gap-3 py-3">
          <Checkbox
            checked={large}
            onCheckedChange={(checked) => change(language, lite, checked)}
          />
          <span className="flex-1 text-callout font-medium text-ink">Larger text</span>
        </label>
        <label className="flex min-h-14 cursor-pointer items-center gap-3 py-3">
          <Checkbox
            checked={contrast}
            onCheckedChange={(checked) => change(language, lite, large, checked)}
          />
          <span className="flex-1 text-callout font-medium text-ink">Stronger contrast</span>
        </label>
        <label className="flex min-h-14 cursor-pointer items-center gap-3 py-3">
          <Checkbox checked={lite} onCheckedChange={(checked) => change(language, checked)} />
          <span className="flex-1 text-callout font-medium text-ink">
            Save data and reduce motion
          </span>
        </label>
      </div>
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
