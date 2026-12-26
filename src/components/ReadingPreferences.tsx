"use client";
import { deskCopy } from "@/lib/desk-language";
import { useSyncExternalStore } from "react";
import { dispatchFillIntent } from "@/lib/refine-event";
import { useSettings, useDisplaySettings } from "@/lib/settings";
import { Select } from "./ui/Select";
import { Toggle } from "./ui/Toggle";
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
type SaveDataConnection = EventTarget & { saveData?: boolean };

function saveDataConnection(): SaveDataConnection | undefined {
  try {
    return (navigator as Navigator & { connection?: SaveDataConnection }).connection;
  } catch {
    return undefined;
  }
}

function subscribeSaveData(onChange: () => void): () => void {
  const connection = saveDataConnection();
  if (!connection?.addEventListener) return () => {};
  connection.addEventListener("change", onChange);
  return () => connection.removeEventListener("change", onChange);
}

function readSaveData(): boolean {
  return Boolean(saveDataConnection()?.saveData);
}

function serverSaveData(): boolean {
  return false;
}

export function useReading() {
  const raw = useSyncExternalStore(listen, snapshot, () => "");
  const saveData = useSyncExternalStore(subscribeSaveData, readSaveData, serverSaveData);
  const { prefs, setPref } = useSettings();
  const [code, mode, size, contrast] = raw.split("/");
  const language = Object.hasOwn(languages, code) ? (code as keyof typeof languages) : "en-ZA";
  const large = prefs.largeText || size === "large";
  const high = prefs.highContrast || contrast === "high";
  // Honour the browser/OS data-saver signal alongside this page's own
  // toggle, so slow connections get the text-first desk without having to
  // find the setting first.
  const lite = prefs.reducedMotion || mode === "lite" || saveData;
  return {
    language,
    copy: deskCopy[language],
    large,
    contrast: high,
    words: languages[language],
    lite,
    change: (lang: string, nextLite: boolean, nextLarge = large, nextHigh = high) => {
      setPref("reducedMotion", nextLite);
      setPref("largeText", nextLarge);
      setPref("highContrast", nextHigh);
      writeStored(
        lang +
          "/" +
          (nextLite ? "lite" : "full") +
          "/" +
          (nextLarge ? "large" : "normal") +
          "/" +
          (nextHigh ? "high" : "normal"),
      );
      window.dispatchEvent(new Event(event));
    },
  };
}
export function ReadingPreferences() {
  const { language, lite, change, large, contrast } = useReading();
  useDisplaySettings();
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
      <div className="divide-y divide-line overflow-hidden rounded-row bg-inset px-4">
        <div className="flex min-h-14 flex-wrap items-center justify-between gap-3 py-2.5">
          <span className="text-callout font-semibold text-ink">Writing language</span>
          <Select
            label="Writing language"
            className="min-w-36"
            value={language}
            onChange={(value) => change(value, lite)}
            options={Object.entries(languages).map(([code, labels]) => ({
              value: code,
              label: labels[0],
            }))}
          />
        </div>
        <div className="py-1">
          <Toggle
            checked={large}
            onChange={(checked) => change(language, lite, checked)}
            label="Larger text"
          />
        </div>
        <div className="py-1">
          <Toggle
            checked={contrast}
            onChange={(checked) => change(language, lite, large, checked)}
            label="Stronger contrast"
          />
        </div>
        <div className="py-1">
          <Toggle
            checked={lite}
            onChange={(checked) => change(language, checked)}
            label="Save data and reduce motion"
          />
        </div>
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
