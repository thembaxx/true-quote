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
function snapshot() {
  try {
    return sessionStorage.getItem(event) ?? fallback;
  } catch {
    return fallback;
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
      fallback =
        lang +
        "/" +
        (lite ? "lite" : "full") +
        "/" +
        (large ? "large" : "normal") +
        "/" +
        (high ? "high" : "normal");
      try {
        sessionStorage.setItem(event, fallback);
      } catch {
        /* In memory only. */
      }
      window.dispatchEvent(new Event(event));
    },
  };
}
export function ReadingPreferences() {
  const { language, words, lite, change, large, contrast } = useReading();
  return (
    <section className="space-y-3 text-body">
      <label className="block font-medium">
        Writing language · this tab
        <select
          className="block min-h-11 w-full rounded-input border border-line-strong bg-shell px-2"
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
      <p className="text-ink-muted">
        Changes writing prompts, shortcuts and key comparison controls. Verified terms and
        explanations stay in English.
      </p>
      <label className="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          checked={large}
          onChange={(e) => change(language, lite, e.target.checked)}
        />
        Larger text
      </label>
      <label className="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          checked={contrast}
          onChange={(e) => change(language, lite, large, e.target.checked)}
        />
        Stronger contrast
      </label>
      <div lang={language}>
        {language !== "en-ZA" && (
          <>
            <p>{words[3]} · Monthly payment</p>
            <p>{words[4]} · Total cost</p>
          </>
        )}
      </div>
      <label className="flex min-h-11 items-center gap-3">
        <input
          className="size-5 shrink-0 accent-accent"
          type="checkbox"
          checked={lite}
          onChange={(e) => change(language, e.target.checked)}
        />
        Save data and reduce motion
      </label>
      <p className="text-ink-muted">
        Use text-first comparisons and ask before downloading the scan reader. PDF text extraction
        still loads a PDF reader.
      </p>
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
