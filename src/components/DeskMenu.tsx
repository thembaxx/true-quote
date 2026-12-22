"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ComparisonLibrary } from "@/components/ComparisonLibrary";
import { CreditLine } from "@/components/CreditLine";
import {
  ArrowCounterClockwise,
  ArrowRight,
  CaretDown,
  Check,
  Monitor,
  Moon,
  Sun,
  UserCircle,
} from "@phosphor-icons/react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { rememberHousehold, forgetHousehold, readHousehold } from "@/lib/household-preference";
import { tabOnly } from "@/lib/branches";
import { IntakeField } from "@/components/intake/IntakeField";
import { Segmented, type SegmentOption } from "@/components/ui/Segmented";
import { Disclosure } from "@/components/ui/Accordion";
import { Sheet } from "@/components/ui/Sheet";
import {
  FIELDS,
  validateStep,
  type FieldId,
  type IntakeAnswers,
  type IntakeValue,
} from "@/lib/intake";
import { duration, ease, press, spring } from "@/lib/motion";
import type { Profile } from "@/lib/profile";
import { ReadingPreferences } from "./ReadingPreferences";
import { useTheme, type ThemeMode } from "@/lib/theme";
import { readLiveDraft, usePersistLiveDraft } from "@/components/live/useLiveDraft";

/** Unsaved details-form edits, kept in this tab so closing Settings mid-edit loses nothing. */
const DETAILS_DRAFT_KEY = "truequote.desk-details";

/** Trust pages reachable from inside a conversation, kept beside Settings. */
const HELP_LINKS: readonly { label: string; href: string }[] = [
  { label: "Settings", href: "/settings" },
  { label: "How it works", href: "/help" },
  { label: "Data & privacy", href: "/data-usage" },
  { label: "Privacy Policy", href: "/privacy" },
  { label: "Accessibility", href: "/accessibility" },
];

/** Profile details that can be set here and reused across comparisons. */
const DETAIL_FIELDS: readonly FieldId[] = [
  "dateOfBirth",
  "monthlyIncome",
  "province",
  "children",
  "adults",
  "chronicSpend",
  "selfEmployed",
];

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

function fromProfile(profile: Profile): IntakeAnswers {
  return {
    dateOfBirth: profile.dateOfBirth || undefined,
    monthlyIncome: profile.monthlyIncomeZar || undefined,
    province: profile.location || undefined,
    children: profile.children,
    adults: profile.adults,
    chronicSpend: profile.chronicMonthlyZar || undefined,
    selfEmployed: profile.selfEmployed,
  };
}

function toProfile(answers: IntakeAnswers): Profile {
  // The form state starts as a copy of the stored profile, so a field the person cleared
  // (key deleted in setAnswer) must stay cleared: merging over the previous profile would
  // resurrect exactly the values they just removed. Absent answers take the unset defaults.
  const merged = { ...answers };
  return {
    dateOfBirth: typeof merged.dateOfBirth === "string" ? merged.dateOfBirth : "",
    monthlyIncomeZar: typeof merged.monthlyIncome === "number" ? merged.monthlyIncome : 0,
    location: typeof merged.province === "string" ? merged.province : "",
    children: typeof merged.children === "number" ? merged.children : 0,
    adults: typeof merged.adults === "number" ? merged.adults : 1,
    chronicMonthlyZar: typeof merged.chronicSpend === "number" ? merged.chronicSpend : 0,
    selfEmployed: merged.selfEmployed === true,
  };
}

function DetailsForm({
  profile,
  onSave,
}: {
  profile: Profile;
  onSave: (profile: Profile) => void;
}) {
  const [answers, setAnswers] = useState<IntakeAnswers>(() => {
    // An unsaved draft from an earlier open is the person's latest edit, so it
    // seeds whole (only the fields this form owns): merging it over the
    // profile would resurrect values they deliberately cleared.
    const draft = readLiveDraft(DETAILS_DRAFT_KEY);
    if (draft) {
      const seeded: IntakeAnswers = {};
      for (const id of DETAIL_FIELDS) {
        if (id in draft) (seeded as Record<string, unknown>)[id] = draft[id];
      }
      return seeded;
    }
    return fromProfile(profile);
  });
  // Persist only after the first edit: a mount-time write would snapshot the
  // profile as a "draft" and later resurrect it over newer profile values.
  const [edited, setEdited] = useState(false);
  const clearDetailsDraft = usePersistLiveDraft(
    edited ? DETAILS_DRAFT_KEY : null,
    answers as unknown as Record<string, unknown>,
  );
  const [errors, setErrors] = useState<Partial<Record<FieldId, string>>>({});
  const [saved, setSaved] = useState(false);
  const reduce = useReducedMotion();
  const fieldsRef = useRef<HTMLDivElement>(null);

  const setAnswer = (id: FieldId, value: IntakeValue) => {
    setEdited(true);
    setSaved(false);
    setAnswers((previous) => {
      const next: IntakeAnswers = { ...previous };
      if (value === undefined || value === null || value === "") delete next[id];
      else (next as Record<string, unknown>)[id] = value;
      return next;
    });
    setErrors((previous) => ({ ...previous, [id]: undefined }));
  };

  const save = () => {
    const found: Partial<Record<FieldId, string>> = {};
    for (const id of DETAIL_FIELDS) {
      const value = answers[id];
      if (value === undefined || value === null || value === "") continue;
      const error = validateStep(id, value, answers);
      if (error) found[id] = error.message;
    }
    if (Object.keys(found).length > 0) {
      setErrors(found);
      // Move the caret to the first field that needs attention, so the error
      // is not only announced but reachable without hunting for it.
      const first = DETAIL_FIELDS.find((id) => found[id]);
      window.requestAnimationFrame(() => {
        const container = first
          ? fieldsRef.current?.querySelector(`[data-field="${first}"]`)
          : null;
        container?.querySelector<HTMLElement>("input, button")?.focus();
      });
      return;
    }
    onSave(toProfile(answers));
    // The draft is committed now: invalidate it (cancelling the pending write
    // so the unmount flush cannot recreate it), or a later profile change
    // would be silently overwritten by this snapshot on the next open.
    // Closing without saving keeps the draft untouched.
    clearDetailsDraft();
    try {
      window.sessionStorage.removeItem(DETAILS_DRAFT_KEY);
    } catch {
      // A refused store only costs the stale draft this visit.
    }
    setSaved(true);
  };

  const [stored, refresh] = useState(readHousehold);
  const [feedback, report] = useState("");
  const firstError = DETAIL_FIELDS.find((id) => errors[id]);

  return (
    <div ref={fieldsRef} className="flex flex-col gap-5">
      {DETAIL_FIELDS.map((id) => {
        const helperId = `menu-${id}-helper`;
        const errorId = `menu-${id}-error`;
        const error = errors[id];
        return (
          <div key={id} data-field={id} className="flex flex-col gap-1">
            <p className="text-callout font-medium text-ink">{FIELDS[id].question}</p>
            <p id={helperId} className="text-footnote text-ink-muted">
              {FIELDS[id].helper}
            </p>
            <div className="mt-1.5">
              <IntakeField
                id={id}
                value={answers[id]}
                answers={answers}
                onChange={(value) => setAnswer(id, value)}
                describedBy={`${helperId}${error ? ` ${errorId}` : ""}`}
                invalid={Boolean(error)}
              />
            </div>
            {error && (
              <p
                id={errorId}
                role={id === firstError ? "alert" : undefined}
                className="mt-1 text-footnote text-warn"
              >
                {error}
              </p>
            )}
          </div>
        );
      })}
      <div className="border-t border-line pt-3 text-body">
        <p>Household shortcut</p>
        {!tabOnly() && (
          <button
            type="button"
            className="min-h-11 font-medium text-ink"
            onClick={() => {
              try {
                rememberHousehold(answers);
                refresh(readHousehold());
                report("Household shortcut saved.");
              } catch {
                report("Check both counts and device storage.");
              }
            }}
          >
            {stored ? "Update" : "Save"} household shortcut
          </button>
        )}
        {stored && (
          <button
            type="button"
            className="block min-h-11 text-catch"
            onClick={() => {
              try {
                forgetHousehold();
                refresh(null);
                report("Household shortcut removed.");
              } catch {
                report("Check device storage and try again.");
              }
            }}
          >
            Remove household shortcut
          </button>
        )}
        <p role="status">{feedback}</p>
      </div>
      <motion.button
        type="button"
        onClick={save}
        whileTap={press}
        transition={spring.snappy}
        className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-accent-fill px-5 text-footnote font-medium text-on-accent transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-accent-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        Save details
      </motion.button>
      <AnimatePresence initial={false}>
        {saved && (
          <motion.p
            role="status"
            initial={{ opacity: 0, y: reduce ? 0 : 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reduce ? 0 : 4 }}
            transition={{ duration: duration.short, ease: ease.out }}
            className="flex items-start gap-1.5 text-footnote text-verify"
          >
            <Check aria-hidden className="mt-0.5 size-4 shrink-0" weight="bold" />
            Details saved.
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * The header menu: the details reused across comparisons and the appearance
 * choice. The sheet is a bottom drawer on a phone and a centred popup on desktop.
 */
export function DeskMenu({
  open,
  onClose,
  profile,
  onProfileChange,
  onReplayOnboarding,
  onExitComplete,
  onSettings,
  conversationTools,
}: {
  open: boolean;
  onClose: () => void;
  onExitComplete?: () => void;
  conversationTools?: ReactNode;
  profile: Profile;
  onProfileChange: (profile: Profile) => void;
  /** Reopen the opening setup with the saved calibration pre-filled. */
  onReplayOnboarding?: () => void;
  /** Open the settings drawer instead of navigating away. */
  onSettings?: () => void;
}) {
  const { mode, setMode } = useTheme();
  const [detailsOpen, setDetailsOpen] = useState(false);
  // The seven-field form mounts on first expand only: mounting it with the
  // sheet made first-open hitch on low-end phones. Draft edits persist to
  // session storage, so a remount next visit re-seeds them.
  const [detailsMounted, setDetailsMounted] = useState(false);
  // The details form starts collapsed on every visit to the menu, not left open from the last.
  /* oxlint-disable react/set-state-in-effect -- resetting local UI state when the menu closes */
  useEffect(() => {
    if (!open) {
      setDetailsOpen(false);
      setDetailsMounted(false);
    }
  }, [open]);
  /* oxlint-enable react/set-state-in-effect */
  const hasDetails = Boolean(
    profile.dateOfBirth ||
    profile.monthlyIncomeZar ||
    profile.location ||
    profile.children ||
    profile.chronicMonthlyZar ||
    profile.selfEmployed,
  );

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Desk menu"
      sidebar
      onExitComplete={onExitComplete}
      footer={
        <motion.button
          type="button"
          onClick={onClose}
          whileTap={press}
          transition={spring.snappy}
          className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-accent-fill px-5 text-callout font-medium text-on-accent transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-accent-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Done
        </motion.button>
      }
    >
      <div className="desk-menu-sections flex flex-col gap-7 pb-2">
        <div className="divide-y divide-line">
          {conversationTools && (
            <Disclosure
              label="Conversation tools"
              triggerClassName="py-3 text-body font-medium text-ink"
              className="review-disclosure"
              contentClassName="pb-0"
            >
              {conversationTools}
            </Disclosure>
          )}
          <Disclosure
            label="Comparison history"
            triggerClassName="py-3 text-body font-medium text-ink"
            className="review-disclosure"
            contentClassName="pb-0"
          >
            <ComparisonLibrary />
          </Disclosure>
        </div>
        <section aria-labelledby="menu-details" className="flex flex-col gap-3">
          <div>
            <h3 id="menu-details" className="font-sans text-title-3 font-semibold text-ink">
              Your details
            </h3>
            <p className="mt-1 text-footnote text-ink-muted">
              Details are optional. Closing this tab clears unsaved details. Saved quotes,
              comparisons and household shortcuts stay on this device.
            </p>
          </div>

          <motion.button
            type="button"
            onClick={() => {
              setDetailsMounted(true);
              setDetailsOpen((value) => !value);
            }}
            aria-expanded={detailsOpen}
            aria-controls="menu-details-fields"
            whileTap={press}
            transition={spring.snappy}
            className="group flex min-h-14 w-full items-center justify-between gap-2.5 rounded-row bg-inset pl-2.5 pr-4 text-left text-callout font-medium text-ink transition-colors duration-short ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-shell focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
          >
            <span className="inline-flex items-center gap-2.5">
              <span className="grid size-8 place-items-center rounded-xs bg-accent-fill text-on-accent">
                <UserCircle aria-hidden weight="fill" className="size-4.5" />
              </span>
              {hasDetails ? "Edit your details" : "Add your details"}
            </span>
            <CaretDown
              aria-hidden
              className={`size-4 shrink-0 text-ink-subtle transition-transform duration-short ease-ui ${
                detailsOpen ? "rotate-180" : ""
              }`}
              weight="bold"
            />
          </motion.button>

          <div
            id="menu-details-fields"
            className="reveal"
            data-open={detailsOpen}
            inert={!detailsOpen}
          >
            <div>
              {detailsMounted && (
                <div className="pt-2">
                  <DetailsForm profile={profile} onSave={onProfileChange} />
                </div>
              )}
            </div>
          </div>
        </section>

        {onReplayOnboarding && (
          <section aria-labelledby="menu-onboarding" className="flex flex-col gap-3">
            <div>
              <h3 id="menu-onboarding" className="font-sans text-title-3 font-semibold text-ink">
                Getting started
              </h3>
            </div>
            <motion.button
              type="button"
              onClick={onReplayOnboarding}
              whileTap={press}
              transition={spring.snappy}
              className="group flex min-h-14 w-full items-center justify-between gap-2.5 rounded-row bg-inset pl-2.5 pr-4 text-left text-callout font-medium text-ink transition-colors duration-short ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <span className="inline-flex items-center gap-2.5">
                <span className="grid size-8 place-items-center rounded-xs bg-accent-fill text-on-accent">
                  <ArrowCounterClockwise aria-hidden weight="bold" className="size-4.5" />
                </span>
                Set comparison defaults
              </span>
            </motion.button>
          </section>
        )}

        <section aria-labelledby="menu-help" className="flex flex-col gap-3">
          <div>
            <h3 id="menu-help" className="font-sans text-title-3 font-semibold text-ink">
              Help &amp; privacy
            </h3>
          </div>
          <ul className="flex flex-col divide-y divide-line overflow-hidden rounded-row bg-inset">
            {HELP_LINKS.map((link) => (
              <li key={link.href}>
                {link.label === "Settings" && onSettings ? (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSettings();
                    }}
                    className="group flex min-h-14 w-full items-center justify-between gap-2.5 px-4 py-3 text-left transition-colors duration-short ease-ui active:bg-muted [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    <span className="text-callout font-medium text-ink">{link.label}</span>
                    <ArrowRight
                      aria-hidden
                      className="size-4 shrink-0 text-ink-subtle transition-transform duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:group-hover:translate-x-0.5 [@media(hover:hover)_and_(pointer:fine)]:group-hover:text-ink"
                      weight="bold"
                    />
                  </button>
                ) : (
                  <Link
                    href={link.href}
                    className="group flex min-h-14 w-full items-center justify-between gap-2.5 px-4 py-3 text-left transition-colors duration-short ease-ui active:bg-muted [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    <span className="text-callout font-medium text-ink">{link.label}</span>
                    <ArrowRight
                      aria-hidden
                      className="size-4 shrink-0 text-ink-subtle transition-transform duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:group-hover:translate-x-0.5 [@media(hover:hover)_and_(pointer:fine)]:group-hover:text-ink"
                      weight="bold"
                    />
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </section>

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
            className="self-start"
          />
        </section>
        <CreditLine />
      </div>
    </Sheet>
  );
}
