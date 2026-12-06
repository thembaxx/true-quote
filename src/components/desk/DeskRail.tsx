"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import {
  CaretUpDown,
  Moon,
  Plus,
  Receipt,
  SlidersHorizontal,
  SquaresFour,
  Sun,
  UserCircle,
} from "@phosphor-icons/react";
import { Brand } from "@/components/brand";
import { useTheme } from "@/lib/theme";
import { profileSummary, type Profile } from "@/lib/profile";

const mountStore = () => () => {};
const mounted = () => true;
const notMounted = () => false;

/**
 * The desk rail, borrowed from the reference workspace: brand, one primary
 * action, then the three places a comparison actually has. Every item works
 * — nothing here is a page that does not exist.
 */
export function DeskRail({
  profile,
  hasMessages,
  optionCount,
  onNewComparison,
  onOpenProfile,
  onOpenWhatIf,
  onJumpToQuotes,
  onJumpToReceipt,
}: {
  profile: Profile;
  hasMessages: boolean;
  optionCount?: number;
  onNewComparison: () => void;
  onOpenProfile: () => void;
  onOpenWhatIf?: () => void;
  onJumpToQuotes: () => void;
  onJumpToReceipt: () => void;
}) {
  const summary = profileSummary(profile);
  const isSet = summary !== "None set";

  return (
    <aside className="desk-rail-surface sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-line lg:flex">
      <div className="px-4 pb-1 pt-5">
        <Link
          href="/"
          aria-label="True Quote home"
          className="inline-flex min-h-11 items-center rounded-control focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
        >
          <Brand />
        </Link>
      </div>

      <div className="px-3 pt-3">
        <button
          type="button"
          onClick={onNewComparison}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[0.7rem] bg-ink px-3 text-footnote font-semibold text-canvas transition-[transform,opacity] duration-short ease-ui hover:opacity-90 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <Plus aria-hidden className="size-4" weight="bold" />
          New comparison
        </button>
      </div>

      <nav aria-label="Desk" className="mt-6 flex flex-col gap-0.5 px-2">
        <p className="px-3 pb-2 font-mono text-micro uppercase tracking-[0.14em] text-ink-subtle">
          The desk
        </p>
        <RailItem
          icon={<SquaresFour aria-hidden className="size-4" />}
          label="Quotes"
          badge={hasMessages && optionCount ? optionCount : undefined}
          active={hasMessages}
          onClick={onJumpToQuotes}
          disabled={!hasMessages}
          hint={hasMessages ? undefined : "Ask a question to start a comparison."}
        />
        <RailItem
          icon={<Receipt aria-hidden className="size-4" />}
          label="Receipts"
          onClick={onJumpToReceipt}
          disabled={!hasMessages}
          hint={hasMessages ? "The record behind the figures." : undefined}
        />
        <RailItem
          icon={<SlidersHorizontal aria-hidden className="size-4" />}
          label="What if"
          onClick={onOpenWhatIf}
          disabled={!onOpenWhatIf}
          hint={onOpenWhatIf ? "Move one number, reprice on this device." : "Available once a turn is priced."}
        />
      </nav>

      <div className="mt-auto flex flex-col gap-1.5 border-t border-line/70 px-3 py-3">
        <ThemeRow />

        <button
          type="button"
          onClick={onOpenProfile}
          className="flex min-h-14 w-full items-center gap-2.5 rounded-[0.65rem] px-2 text-left transition-colors duration-short hover:bg-surface/70 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
        >
                    <span
            aria-hidden
            className={`grid size-9 shrink-0 place-items-center overflow-hidden rounded-full border bg-surface ${
              isSet ? "border-accent/30 text-accent" : "border-line text-ink-subtle"
            }`}
          >
            <UserCircle className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-footnote font-semibold text-ink">
              {isSet ? "Your details" : "Add your details"}
            </span>
            <span className="block truncate text-caption text-ink-subtle">
              {isSet ? summary : "Optional · stays on this device"}
            </span>
          </span>
          <CaretUpDown aria-hidden className="size-3.5 shrink-0 text-ink-subtle" />
        </button>

        <p className="px-2 pb-1 text-caption leading-relaxed text-ink-subtle">
          Indicative 2025 rate tables. No account, no phone number.
        </p>
      </div>
    </aside>
  );
}

function RailItem({
  icon,
  label,
  badge,
  active = false,
  disabled = false,
  hint,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  badge?: number;
  active?: boolean;
  disabled?: boolean;
  hint?: string;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-current={active ? "page" : undefined}
      title={hint}
      className={`group/nav flex min-h-11 w-full items-center gap-2.5 rounded-[0.65rem] border px-3 text-left text-footnote transition-[background-color,color,border-color] duration-short ease-ui focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent ${
        active
          ? "border-line bg-surface text-ink shadow-rest"
          : "border-transparent text-ink-muted hover:bg-surface/70 hover:text-ink"
      } disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:bg-transparent`}
    >
      <span className={active ? "text-accent" : "text-ink-subtle group-hover/nav:text-ink-muted"}>
        {icon}
      </span>
      <span className="flex-1 font-medium">{label}</span>
      {badge ? (
        <span className="figure rounded-full border border-line bg-muted px-1.5 py-0.5 text-[0.6875rem] text-ink-muted">
          {badge}
        </span>
      ) : null}
    </button>
  );
}

/** Appearance, with the palette change radiating from the control itself. */
function ThemeRow() {
  const { resolved, setMode } = useTheme();
  const ready = useSyncExternalStore(mountStore, mounted, notMounted);
  const dark = ready && resolved === "dark";

  function toggle(event: React.MouseEvent<HTMLButtonElement>) {
    const next = resolved === "dark" ? "light" : "dark";
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const doc = document as Document & {
      startViewTransition?: (update: () => void) => { ready: Promise<void> };
    };
    if (!doc.startViewTransition || reduced) {
      setMode(next);
      return;
    }
    const box = event.currentTarget.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    const transition = doc.startViewTransition(() => setMode(next));
    transition.ready
      .then(() => {
        document.documentElement.animate(
          { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
          {
            duration: 620,
            easing: "cubic-bezier(.32,.72,0,1)",
            pseudoElement: "::view-transition-new(root)",
          },
        );
      })
      .catch(() => {});
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      onClick={toggle}
      className="flex min-h-11 w-full items-center justify-between gap-2 rounded-[0.65rem] border border-line bg-surface px-3 text-footnote text-ink-muted transition-colors duration-short hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <span className="inline-flex items-center gap-2">
        {dark ? (
          <Moon aria-hidden className="size-4 text-accent" />
        ) : (
          <Sun aria-hidden className="size-4 text-accent" />
        )}
        {dark ? "Dark theme" : "Light theme"}
      </span>
      <span
        aria-hidden
        className="grid size-6 place-items-center rounded-full border border-line bg-canvas-deep text-ink-subtle"
      >
        {dark ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
      </span>
    </button>
  );
}
