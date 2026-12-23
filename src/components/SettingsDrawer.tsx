"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SpeakerHigh, Stop } from "@phosphor-icons/react";
import { Segmented } from "@/components/ui/Segmented";
import { Select } from "@/components/ui/Select";
import { Slider } from "@/components/ui/Slider";
import { Toggle } from "@/components/ui/Toggle";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { useVoice } from "@/components/Voice";
import { useDisplaySettings, useSettings } from "@/lib/settings";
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

type Tab = "voice" | "display" | "privacy" | "notifications";
const SETTINGS_TAB = "settingsTab";

export function readSettingsTab(search: string): Tab {
  const value = new URLSearchParams(search).get(SETTINGS_TAB);
  return value === "display" || value === "privacy" || value === "notifications" ? value : "voice";
}

export interface SettingsDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function SettingsDrawer({ open, onClose }: SettingsDrawerProps) {
  const session = useVoice();
  const { prefs, setPref } = useSettings();
  const { setLargeText, setHighContrast } = useDisplaySettings();
  const [tab, setTab] = useState<Tab>("voice");

  // ---- Voice tab state ----
  const [voiceOptions, setVoiceOptions] = useState<PlaybackOptions>(
    session ? session.options : defaultPlayback,
  );
  const [providers, setProviders] = useState<Provider[] | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [note, setNote] = useState("");
  const player = useRef<ReturnType<typeof startPlayback> | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/speech", { signal: controller.signal, cache: "no-store" })
      .then((r) => r.json())
      .then((data) =>
        setProviders(
          Object.keys(cloudVoices)
            .filter((p) => data.providers?.includes(p) || p === "device")
            .map((p) => p as Provider),
        ),
      )
      .catch(() => setProviders(["device"]));
    return () => controller.abort();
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
      open={open}
      onClose={onClose}
      title="Settings"
      sidebar
      footer={
        <div className="flex gap-2">
          <Button variant="ghost" onClick={onClose}>
            Done
          </Button>
        </div>
      }
    >
      <div className="space-y-6">
        <div className="space-y-1 px-2">
          <Segmented
            label="Settings sections"
            className="grid w-full grid-cols-2 min-[400px]:grid-cols-4 [&>*]:min-w-0 [&>*]:px-2"
            value={tab}
            onValueChange={changeTab}
            options={[
              { value: "voice", label: "Voice" },
              { value: "display", label: "Display" },
              { value: "privacy", label: "Privacy" },
              { value: "notifications", label: "Notifications" },
            ]}
          />
        </div>

        <section className="space-y-4">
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

              <Toggle
                checked={prefs.reducedMotion}
                onChange={() => setPref("reducedMotion", !prefs.reducedMotion)}
                label="Reduce motion"
                description="Animation becomes a short fade; nothing loops while you read."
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
              <Toggle
                checked={prefs.largeText}
                onChange={() => setLargeText(!prefs.largeText)}
                label="Larger text"
                description="Increases body text size across the desk."
              />
              <Toggle
                checked={prefs.highContrast}
                onChange={() => setHighContrast(!prefs.highContrast)}
                label="High contrast"
                description="Stronger borders and colour separation."
              />
            </div>
          )}

          {tab === "privacy" && (
            <div className="space-y-3">
              <Toggle
                checked={prefs.contactConsentDefault}
                onChange={() => setPref("contactConsentDefault", !prefs.contactConsentDefault)}
                label="Allow contact by default"
                description="Opt-in. Contact never gates a comparison."
              />
              <Button
                variant="secondary"
                onClick={() => {
                  const quotes = readSavedQuotes(window.localStorage);
                  downloadText("quotes.json", "application/json", JSON.stringify(quotes, null, 2));
                }}
              >
                Export my data
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  clearAllSavedQuotes();
                }}
              >
                Delete saved quotes
              </Button>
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
