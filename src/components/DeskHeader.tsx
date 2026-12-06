"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  CaretLeft,
  FadersHorizontal,
  Plus,
  UserCircle,
} from "@phosphor-icons/react";
import { Brand } from "@/components/brand";
import { ProfileFields } from "@/components/ProfileFields";
import { ThemeSwitch } from "@/components/theme-switch";
import { Button } from "@/components/ui/Button";
import { Segmented } from "@/components/ui/Segmented";
import { Sheet } from "@/components/ui/Sheet";
import { useTheme, type ThemeMode } from "@/lib/theme";
import { profileSummary, type Profile } from "@/lib/profile";

export type DeskPanel = "menu" | "details";

/**
 * One chrome for the desk at every width. The page keeps the whole width for
 * the comparison; the actions sit here, never in a fixed rail.
 */
export function DeskHeader({
  profile,
  onProfileChange,
  onNewComparison,
  hasMessages = false,
  panel,
  onPanelChange,
}: {
  profile: Profile;
  onProfileChange: (next: Profile) => void;
  onNewComparison: () => void;
  hasMessages?: boolean;
  panel: DeskPanel | null;
  onPanelChange: (panel: DeskPanel | null) => void;
}) {
  const { mode, setMode } = useTheme();
  const summary = profileSummary(profile);
  const isSet = summary !== "None set";
  const close = () => onPanelChange(null);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line bg-canvas/88 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-[86rem] items-center justify-between gap-3 px-4 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/"
              aria-label="True Quote home"
              className="inline-flex min-h-11 items-center rounded-control focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
            >
              <Brand />
            </Link>
            <span aria-hidden className="hidden h-4 w-px bg-line-strong sm:block" />
            <span className="hidden whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.14em] text-ink-subtle lg:block">
              The quote desk
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
            {hasMessages && (
              <button
                type="button"
                onClick={onNewComparison}
                aria-label="New comparison"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-control px-2 text-footnote font-semibold text-ink transition-colors duration-short hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:border sm:border-line sm:px-3"
              >
                <Plus aria-hidden className="size-4 text-accent" weight="bold" />
                <span className="hidden whitespace-nowrap lg:inline">New comparison</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onPanelChange("details")}
              aria-label={isSet ? "Your details: " + summary : "Add your details"}
              className="hidden min-h-11 max-w-[16rem] items-center gap-1.5 rounded-control px-2.5 text-footnote text-ink-muted transition-colors duration-short hover:bg-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:inline-flex"
            >
              <FadersHorizontal aria-hidden className="size-4 shrink-0" />
              <span className="hidden lg:inline">{isSet ? summary : "Add your details"}</span>
              <span className="lg:hidden">{isSet ? "Details" : "Add details"}</span>
            </button>

            <ThemeSwitch className="size-11" />

            <Link
              href="/"
              className="hidden min-h-11 items-center gap-1.5 rounded-control px-3 text-footnote font-medium text-ink-muted transition-colors duration-short hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent lg:inline-flex"
            >
              Back to site
              <ArrowUpRight aria-hidden className="size-3.5" weight="bold" />
            </Link>

            <button
              type="button"
              onClick={() => onPanelChange("menu")}
              aria-label="More options"
              aria-haspopup="dialog"
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-control text-ink-muted transition-colors duration-short hover:bg-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent md:hidden"
            >
              <span aria-hidden className="flex items-center gap-1">
                <span className="size-[3px] rounded-full bg-current" />
                <span className="size-[3px] rounded-full bg-current" />
                <span className="size-[3px] rounded-full bg-current" />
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
              <span aria-hidden className="grid size-9 place-items-center rounded-control border border-line text-accent">
                <Plus className="size-4" weight="bold" />
              </span>
              <span className="flex-1">
                <span className="block text-callout font-semibold text-ink">New comparison</span>
                <span className="block text-caption text-ink-muted">Clear the desk and start clean.</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => onPanelChange("details")}
              className="flex min-h-14 w-full items-center gap-3 rounded-input px-3 text-left transition-colors duration-short hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
            >
              <span aria-hidden className="grid size-9 place-items-center rounded-control border border-line text-ink-muted">
                <UserCircle className="size-4" />
              </span>
              <span className="flex-1">
                <span className="block text-callout font-semibold text-ink">Your details</span>
                <span className="block truncate text-caption text-ink-muted">{summary}</span>
              </span>
            </button>

            <div className="mt-2 flex flex-col gap-2 border-t border-line px-1 pt-4">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-subtle">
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
              className="mt-2 flex min-h-14 items-center justify-between gap-3 rounded-input border-t border-line px-3 pt-3 text-callout font-semibold text-ink transition-colors duration-short hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
            >
              Back to site
              <ArrowUpRight aria-hidden className="size-4 text-ink-subtle" />
            </Link>

            <p className="mt-1 px-1 text-caption leading-relaxed text-ink-subtle">
              Indicative 2025 rate tables. No broker unless you ask for a callback.
            </p>
          </div>
        )}

        {panel === "details" && (
          <div className="flex flex-col gap-5 pb-2">
            <button
              type="button"
              onClick={() => onPanelChange("menu")}
              className="inline-flex min-h-11 items-center gap-1 self-start rounded-control pr-3 text-footnote font-semibold text-ink-muted transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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
