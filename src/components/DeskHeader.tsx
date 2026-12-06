"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CaretLeft,
  FadersHorizontal,
  Moon,
  Plus,
  Sun,
  UserCircle,
} from "@phosphor-icons/react";
import { Brand } from "@/components/brand";
import { ProfileFields } from "@/components/ProfileFields";
import { Button } from "@/components/ui/Button";
import { Segmented } from "@/components/ui/Segmented";
import { Sheet } from "@/components/ui/Sheet";
import { useTheme, type ThemeMode } from "@/lib/theme";
import { profileSummary, type Profile } from "@/lib/profile";

type Panel = "menu" | "details";

/**
 * The quote desk header: 44px, the brand left, details and more right.
 * Everything that used to compete for the first tap lives in one sheet.
 */
export function DeskHeader({
  profile,
  onProfileChange,
  onNewComparison,
}: {
  profile: Profile;
  onProfileChange: (next: Profile) => void;
  onNewComparison: () => void;
}) {
  const [panel, setPanel] = useState<Panel | null>(null);
  const { mode, setMode } = useTheme();
  const summary = profileSummary(profile);
  const isSet = summary !== "None set";

  const close = () => setPanel(null);

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line/80 bg-canvas">
        <div className="mx-auto flex h-11 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link
            href="/"
            aria-label="True Quote home"
            className="inline-flex min-h-11 items-center rounded-control focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
          >
            <Brand />
          </Link>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPanel("details")}
              aria-label={isSet ? "Your details: " + summary : "Add your details"}
              className="hidden min-h-11 max-w-[46vw] items-center gap-1.5 rounded-full px-2.5 text-footnote text-ink-muted transition-colors duration-short hover:bg-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent min-[380px]:inline-flex"
            >
              <FadersHorizontal aria-hidden className="size-4 shrink-0" />
              <span className="shrink-0">{isSet ? "Details" : "Add details"}</span>
              {isSet && <span className="truncate text-ink-subtle">{summary}</span>}
            </button>
            <button
              type="button"
              onClick={() => setPanel("menu")}
              aria-label="More options"
              aria-haspopup="dialog"
              className="inline-flex size-11 items-center justify-center rounded-full text-ink-muted transition-colors duration-short hover:bg-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <span aria-hidden className="flex items-center gap-0.5">
                <span className="size-1 rounded-full bg-current" />
                <span className="size-1 rounded-full bg-current" />
                <span className="size-1 rounded-full bg-current" />
              </span>
            </button>
          </div>
        </div>
      </header>

      <Sheet
        open={panel !== null}
        onClose={close}
        title={panel === "details" ? "Your details" : "More"}
        snap={panel === "details" ? "tall" : "auto"}
      >
        {panel === "menu" && (
          <div className="flex flex-col gap-1 pb-2">
            <p className="px-1 pb-2 text-footnote text-ink-muted">
              One desk, no account. Comparison is never gated behind a phone number.
            </p>

            <button
              type="button"
              onClick={() => {
                close();
                onNewComparison();
              }}
              className="flex min-h-14 w-full items-center gap-3 rounded-input px-3 text-left transition-colors duration-short hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
            >
              <span aria-hidden className="grid size-9 place-items-center rounded-full bg-accent-soft text-accent">
                <Plus className="size-4" weight="bold" />
              </span>
              <span className="flex-1">
                <span className="block text-callout font-semibold text-ink">New comparison</span>
                <span className="block text-caption text-ink-muted">Clear the desk and start clean.</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => setPanel("details")}
              className="flex min-h-14 w-full items-center gap-3 rounded-input px-3 text-left transition-colors duration-short hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
            >
              <span aria-hidden className="grid size-9 place-items-center rounded-full bg-muted text-ink-muted">
                <UserCircle className="size-4" />
              </span>
              <span className="flex-1">
                <span className="block text-callout font-semibold text-ink">Your details</span>
                <span className="block truncate text-caption text-ink-muted">{summary}</span>
              </span>
            </button>

            <div className="flex items-center justify-between gap-4 rounded-input px-3 py-3">
              <span className="flex items-center gap-2 text-callout font-semibold text-ink">
                {mode === "dark" ? (
                  <Moon aria-hidden className="size-4 text-ink-muted" />
                ) : (
                  <Sun aria-hidden className="size-4 text-ink-muted" />
                )}
                Appearance
              </span>
              <Segmented<ThemeMode>
                value={mode}
                onValueChange={setMode}
                label="Appearance"
                options={[
                  { value: "auto", label: "Auto" },
                  { value: "light", label: "Light" },
                  { value: "dark", label: "Dark" },
                ]}
              />
            </div>

            <Link
              href="/"
              className="flex min-h-14 items-center justify-between gap-3 rounded-input px-3 text-callout font-semibold text-ink transition-colors duration-short hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
            >
              Back to site
              <ArrowUpRight aria-hidden className="size-4 text-ink-subtle" />
            </Link>

            <p className="mt-2 border-t border-line px-1 pt-3 text-caption text-ink-subtle">
              Indicative 2025 rate tables. No broker unless you ask for a callback.
            </p>
          </div>
        )}

        {panel === "details" && (
          <div className="flex flex-col gap-5 pb-2">
            <button
              type="button"
              onClick={() => setPanel("menu")}
              className="inline-flex min-h-11 items-center gap-1 self-start rounded-full pr-3 text-footnote font-semibold text-ink-muted transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <CaretLeft aria-hidden className="size-4" />
              More
            </button>
            <p className="text-body text-ink-muted">
              Optional. These details change the caveats and the live shortfall, never a rate-table figure.
            </p>
            <ProfileFields profile={profile} onChange={onProfileChange} />
            <Button variant="secondary" fullWidth onClick={close}>
              Done
            </Button>
          </div>
        )}
      </Sheet>
    </>
  );
}
