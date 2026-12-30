"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

declare global {
  interface Window {
    __quotedeskInstallPrompt?: InstallPromptEvent | null;
    __quotedeskAppInstalled?: boolean;
  }
}

type InstallState = {
  canInstall: boolean;
  installed: boolean;
  ios: boolean;
};

const INITIAL: InstallState = { canInstall: false, installed: false, ios: false };

function isStandalone(): boolean {
  try {
    return (
      window.matchMedia("(display-mode: standalone)").matches ||
      window.matchMedia("(display-mode: minimal-ui)").matches ||
      window.matchMedia("(display-mode: fullscreen)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true
    );
  } catch {
    return false;
  }
}

function isIos(): boolean {
  try {
    return (
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
    );
  } catch {
    return false;
  }
}

function readState(): InstallState {
  const installed = Boolean(window.__quotedeskAppInstalled) || isStandalone();
  return {
    canInstall: Boolean(window.__quotedeskInstallPrompt) && !installed,
    installed,
    ios: isIos(),
  };
}

/**
 * Install entry in Settings. Chromium's deferred prompt is offered directly;
 * iOS shows the Share menu path; other browsers point at their own install menu.
 * Once the app runs standalone the section becomes a quiet confirmation.
 */
export function InstallApp() {
  const [state, setState] = useState<InstallState>(INITIAL);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const refresh = () => setState(readState());
    const onPrompt = () => {
      setNote("");
      refresh();
    };
    refresh();
    window.addEventListener("quotedesk:installprompt", onPrompt);
    window.addEventListener("quotedesk:installed", refresh);
    const standalone = window.matchMedia("(display-mode: standalone)");
    standalone.addEventListener?.("change", refresh);
    return () => {
      window.removeEventListener("quotedesk:installprompt", onPrompt);
      window.removeEventListener("quotedesk:installed", refresh);
      standalone.removeEventListener?.("change", refresh);
    };
  }, []);

  async function install() {
    const prompt = window.__quotedeskInstallPrompt;
    if (!prompt) return;
    setBusy(true);
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      window.__quotedeskInstallPrompt = null;
      setState(readState());
      setNote(
        choice.outcome === "accepted"
          ? "QuoteDesk is being installed."
          : "Install cancelled. You can install again from your browser menu.",
      );
    } catch {
      window.__quotedeskInstallPrompt = null;
      setState(readState());
      setNote("Install was unavailable. Use your browser menu to install QuoteDesk.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="menu-install" className="flex flex-col gap-2">
      <h3 id="menu-install" className="font-sans text-title-3 font-semibold text-ink">
        Install app
      </h3>
      {state.installed ? (
        <p className="text-caption text-ink-muted">
          QuoteDesk is installed on this device and opens full screen.
        </p>
      ) : (
        <>
          <p className="text-caption text-ink-muted">
            Add QuoteDesk to your home screen. It opens full screen, shows saved comparisons and
            keeps your draft in this tab while offline.
          </p>
          {state.canInstall ? (
            <Button variant="secondary" size="sm" loading={busy} onClick={() => void install()}>
              Install QuoteDesk
            </Button>
          ) : state.ios ? (
            <p className="text-caption text-ink-muted">
              Open the Share menu in your browser, then choose Add to Home Screen.
            </p>
          ) : (
            <p className="text-caption text-ink-muted">
              Open your browser menu and choose Install app or Add to Home screen.
            </p>
          )}
          {note && (
            <p role="status" className="text-caption text-ink-muted">
              {note}
            </p>
          )}
        </>
      )}
    </section>
  );
}
