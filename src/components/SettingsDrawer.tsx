"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { SpeakerHigh } from "@phosphor-icons/react/dist/csr/SpeakerHigh";
import { Stop } from "@phosphor-icons/react/dist/csr/Stop";
import { Monitor } from "@phosphor-icons/react/dist/csr/Monitor";
import { Moon } from "@phosphor-icons/react/dist/csr/Moon";
import { Sun } from "@phosphor-icons/react/dist/csr/Sun";
import { Segmented, type SegmentOption } from "@/components/ui/Segmented";
import { InstallApp } from "./InstallApp";
import { ReadingPreferences } from "./ReadingPreferences";
import { useTheme, type ThemeMode } from "@/lib/theme";

import { Select } from "@/components/ui/Select";
import { Slider } from "@/components/ui/Slider";
import { Toggle } from "@/components/ui/Toggle";
import { Button } from "@/components/ui/Button";
import { HoldToConfirmButton } from "@/components/ui/HoldToConfirmButton";
import { Sheet } from "@/components/ui/Sheet";
import { useVoice } from "@/components/Voice";
import { useSettings } from "@/lib/settings";
import { clearAllSavedQuotes, readSavedQuotes } from "@/lib/saved-quotes";
import { downloadText } from "@/lib/desk-export";
import {
  defaultPlayback,
  providerNames,
  cloudVoices,
  startPlayback,
  type PlaybackOptions,
  type Provider,
} from "@/lib/speech";

const THEME_OPTIONS: readonly SegmentOption<ThemeMode>[] = [
  {
    value: "auto",
    label: "System",
    icon: <Monitor aria-hidden className="size-4" weight="regular" />,
    activeIcon: <Monitor aria-hidden className="size-4" weight="fill" />,
  },
  {
    value: "light",
    label: "Light",
    icon: <Sun aria-hidden className="size-4" weight="regular" />,
    activeIcon: <Sun aria-hidden className="size-4" weight="fill" />,
  },
  {
    value: "dark",
    label: "Dark",
    icon: <Moon aria-hidden className="size-4" weight="regular" />,
    activeIcon: <Moon aria-hidden className="size-4" weight="fill" />,
  },
];

type Tab = "voice" | "display" | "privacy" | "notifications";
const SETTINGS_TAB = "settingsTab";

export function readSettingsTab(search: string): Tab {
  const value = new URLSearchParams(search).get(SETTINGS_TAB);
  return value === "display" || value === "privacy" || value === "notifications" ? value : "voice";
}

export interface SettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  returnFocus?: () => HTMLElement | null;
}

export function SettingsDrawer({ open, onClose, returnFocus }: SettingsDrawerProps) {
  const session = useVoice();
  const { prefs, setPref } = useSettings();
  const { mode, setMode } = useTheme();
  const [tab, setTab] = useState<Tab>("voice");

  // ---- Voice tab state ----
  const [voiceOptions, setVoiceOptions] = useState<PlaybackOptions>(
    session ? session.options : defaultPlayback,
  );
  const [providers, setProviders] = useState<Provider[] | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [note, setNote] = useState("");
  const [privacyStatus, setPrivacyStatus] = useState("");
  const player = useRef<ReturnType<typeof startPlayback> | null>(null);

  useEffect(() => {
    if (!open || providers !== null) return;
    const controller = new AbortController();
    void fetch("/api/speech", { signal: controller.signal, cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { providers: [] }))
      .then((data) => {
        if (controller.signal.aborted) return;
        const allowed = Array.isArray(data.providers) ? data.providers : [];
        setProviders([
          "device",
          ...(Object.keys(cloudVoices).filter((p) => allowed.includes(p)) as Provider[]),
        ]);
      })
      .catch(() => {
        if (!controller.signal.aborted) setProviders(["device"]);
      });
    return () => controller.abort();
  }, [open, providers]);

  useEffect(() => {
    if (!open && player.current) {
      player.current.stop();
      player.current = null;
      setPreviewing(false);
    }
  }, [open]);

  useEffect(() => {
    return () => {
      player.current?.stop();
      player.current = null;
    };
  }, []);

  const saveVoice = useCallback(
    (next: PlaybackOptions) => {
      setVoiceOptions(next);
      if (session) session.save(next, session.autoRead, session.conversation);
    },
    [session],
  );

  const local = voiceOptions.provider === "device";
  const voices: { value: string; label: string }[] = local
    ? [{ value: "", label: "Automatic (prefer SA English)" }]
    : Object.entries(cloudVoices[voiceOptions.provider as Exclude<Provider, "device">] ?? {}).map(
        ([key, name]) => ({ value: key, label: name }),
      );
  const ready = local || Boolean(providers?.includes(voiceOptions.provider));

  const setProvider = (value: string) => {
    const next = value as Provider;
    saveVoice({
      ...voiceOptions,
      provider: next,
      voice:
        next === "device"
          ? ""
          : (Object.keys(cloudVoices[next as Exclude<Provider, "device">] ?? {})[0] ?? ""),
    });
    setNote("");
  };

  const handlePreview = () => {
    if (previewing) {
      player.current?.stop();
      player.current = null;
      setPreviewing(false);
      return;
    }
    setPreviewing(true);
    player.current = startPlayback(
      "Welcome to QuoteDesk. Check the fees and exclusions before comparing monthly payments.",
      voiceOptions,
      (_state, message) => {
        setNote(message || "");
      },
      () => {
        setPreviewing(false);
        player.current = null;
        setNote("");
      },
    );
  };

  useEffect(() => {
    if (!open) return;
    const sync = () => setTab(readSettingsTab(window.location.search));
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, [open]);

  const changeTab = (next: Tab) => {
    setTab(next);
    const url = new URL(window.location.href);
    url.searchParams.set(SETTINGS_TAB, next);
    window.history.replaceState(window.history.state, "", url);
  };

  return (
    <Sheet
      returnFocus={returnFocus}
      open={open}
      onClose={onClose}
      title="Settings"
      sidebar
      compactHeader
    >
      <div className="desk-settings space-y-6">
        <Segmented
          label="Settings sections"
          className="grid w-full grid-cols-2 rounded-control [&>*]:min-w-0 [&>*]:px-1 [&>*]:rounded-mini [&_span]:whitespace-normal [&_span]:wrap-anywhere"
          value={tab}
          onValueChange={changeTab}
          options={[
            { value: "voice", label: "Voice" },
            { value: "display", label: "Display" },
            { value: "privacy", label: "Privacy" },
            { value: "notifications", label: "Notifications" },
          ]}
        />

        <section
          key={tab}
          className={prefs.reducedMotion ? "space-y-4" : "settings-panel space-y-4"}
        >
          {tab === "voice" && (
            <div className="space-y-4">
              <Select
                showLabel
                label="Voice provider"
                value={voiceOptions.provider}
                onChange={setProvider}
                options={[
                  { value: "device", label: "On this device" },
                  ...(providers ?? [])
                    .filter((p) => p !== "device")
                    .map((p) => ({ value: p, label: providerNames[p] ?? p })),
                ]}
              />

              <Select
                showLabel
                label="Playback voice"
                value={voiceOptions.voice}
                onChange={(value) => saveVoice({ ...voiceOptions, voice: value })}
                options={voices}
                disabled={!ready}
              />

              <Slider
                label="Speaking speed"
                value={voiceOptions.speed}
                min={0.6}
                max={1.6}
                step={0.1}
                format={(value) => `${value.toFixed(1)}×`}
                onChange={(value) => saveVoice({ ...voiceOptions, speed: value })}
              />

              {ready ? (
                <button
                  type="button"
                  disabled={!ready}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xs px-3 text-center text-body font-medium text-ink-muted disabled:opacity-50 [@media(hover:hover)_and_(pointer:fine)]:enabled:hover:bg-muted focus-visible:outline-2 focus-visible:outline-accent"
                  onClick={handlePreview}
                >
                  {previewing ? (
                    <Stop aria-hidden className="size-4" />
                  ) : (
                    <SpeakerHigh aria-hidden className="size-4" />
                  )}
                  {previewing ? "Stop preview" : "Preview voice"}
                </button>
              ) : (
                <p className="text-caption text-ink-muted">
                  Cloud voices unavailable. Device voices still work.
                </p>
              )}
              {note && <p className="mt-1 text-caption text-ink-subtle">{note}</p>}
            </div>
          )}

          {tab === "display" && (
            <div className="space-y-3">
              <Toggle
                checked={prefs.reducedMotion}
                onChange={() => setPref("reducedMotion", !prefs.reducedMotion)}
                label="Reduce motion"
                description="Animation becomes a short fade; nothing loops while you read."
              />
              <ReadingPreferences />
              <section aria-labelledby="menu-theme" className="flex flex-col gap-3">
                <div>
                  <h3 id="menu-theme" className="font-sans text-title-3 font-semibold text-ink">
                    Appearance
                  </h3>
                </div>
                <Segmented<ThemeMode>
                  value={mode}
                  onValueChange={setMode}
                  label="Appearance"
                  options={THEME_OPTIONS}
                  className="grid w-full grid-cols-3 [&>*]:min-w-0 [&>*]:px-1 [&_span]:whitespace-normal [&_span]:wrap-anywhere [&_svg]:max-[380px]:hidden"
                />
              </section>
              <InstallApp />
              <Toggle
                checked={prefs.sounds}
                onChange={() => setPref("sounds", !prefs.sounds)}
                label="Interface sounds"
                description="Soft clicks for selections and a chime for confirmations."
              />
              <Toggle
                checked={prefs.haptics}
                onChange={() => setPref("haptics", !prefs.haptics)}
                label="Subtle haptics"
                description="Light vibration for switches, deck snaps, and confirmations on supported phones."
              />
            </div>
          )}

          {tab === "privacy" && (
            <div className="space-y-4">
              <p className="text-body text-ink-muted">
                Choose whether to request a callback when you shortlist a quote.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  variant="secondary"
                  onClick={() => {
                    const quotes = readSavedQuotes(window.localStorage);
                    downloadText(
                      "quotes.json",
                      "application/json",
                      JSON.stringify(quotes, null, 2),
                    );
                    setPrivacyStatus(
                      `Exported ${quotes.length} ${quotes.length === 1 ? "saved quote" : "saved quotes"}.`,
                    );
                  }}
                >
                  Export my data
                </Button>
                <HoldToConfirmButton
                  ariaLabel="Hold to delete all saved quotes from this device"
                  idleLabel="Delete saved quotes"
                  holdingLabel="Keep holding…"
                  confirmedLabel="Deleted"
                  dialogTitle="Delete all saved quotes?"
                  dialogDescription="This removes every saved quote stored in this browser. Your current tab conversation stays until you start a new comparison."
                  dialogConfirmLabel="Delete saved quotes"
                  dialogCancelLabel="Keep saved quotes"
                  onConfirm={() => {
                    const count = readSavedQuotes(window.localStorage).length;
                    clearAllSavedQuotes();
                    setPrivacyStatus(
                      count > 0
                        ? `Deleted ${count} ${count === 1 ? "saved quote" : "saved quotes"} from this device.`
                        : "There were no saved quotes to delete.",
                    );
                  }}
                />
              </div>
              {privacyStatus && (
                <p role="status" className="text-footnote text-ink-muted">
                  {privacyStatus}
                </p>
              )}
              <p className="text-footnote text-ink-muted">
                Read how QuoteDesk handles your details in the{" "}
                <Link
                  href="/privacy"
                  onClick={onClose}
                  className="font-medium text-accent underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  Privacy Policy
                </Link>
                .
              </p>
            </div>
          )}

          {tab === "notifications" && (
            <div className="space-y-3">
              <Toggle
                checked={prefs.quoteReminders}
                onChange={() => setPref("quoteReminders", !prefs.quoteReminders)}
                label="Quote reminders"
                description="Reminders for quotes you are weighing."
              />
              <Toggle
                checked={prefs.offerUpdates}
                onChange={() => setPref("offerUpdates", !prefs.offerUpdates)}
                label="Offer updates"
                description="Alerts when a saved quote's figures change."
              />
            </div>
          )}
        </section>
      </div>
    </Sheet>
  );
}
