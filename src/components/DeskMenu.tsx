"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ComparisonLibrary } from "@/components/ComparisonLibrary";
import { CreditLine } from "@/components/CreditLine";
import { ArrowRight, CaretDown, Check, Monitor, Moon, Sun } from "@phosphor-icons/react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { rememberHousehold, forgetHousehold, readHousehold } from "@/lib/household-preference";
import { tabOnly } from "@/lib/branches";
import { IntakeField } from "@/components/intake/IntakeField";
import { FieldHint } from "@/components/ui/FieldHint";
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
  const reduce = useAppReducedMotion();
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
        const errorId = `menu-${id}-error`;
        const error = errors[id];
        return (
          <div key={id} data-field={id} className="flex flex-col gap-1">
            <div className="flex items-center gap-1">
              <p className="text-callout font-semibold text-ink">{FIELDS[id].label}</p>
              {FIELDS[id].helper && <FieldHint label={FIELDS[id].label} text={FIELDS[id].helper} />}
            </div>
            <div className="mt-1.5">
              <IntakeField
                id={id}
                value={answers[id]}
                answers={answers}
                onChange={(value) => setAnswer(id, value)}
                describedBy={error ? errorId : undefined}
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

      {!tabOnly() && (
        <button
          type="button"
          className="min-h-11 font-semibold text-ink"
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
      {feedback && <p role="status">{feedback}</p>}
      <motion.button
        type="button"
        onClick={save}
        whileTap={press}
        transition={spring.snappy}
        className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-accent-fill px-5 text-footnote font-semibold text-on-accent transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-accent-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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
  const reduce = useAppReducedMotion();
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
          whileTap={reduce ? undefined : press}
          transition={spring.snappy}
          className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-accent-fill px-5 text-callout font-semibold text-on-accent transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-accent-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Done
        </motion.button>
      }
    >
      <div className="desk-menu-sections flex flex-col gap-4 pb-2">
        <div className="flex flex-col divide-y divide-line overflow-hidden rounded-row bg-fill">
          <Disclosure
            label="History"
            triggerClassName="min-h-12 px-4 py-3 text-body font-semibold text-ink"
            contentClassName="flex flex-col gap-3 px-4"
          >
            {conversationTools && (
              <div>
                <p className="text-subhead font-semibold text-secondary-label">
                  Conversation tools
                </p>
                {conversationTools}
              </div>
            )}
            <ComparisonLibrary />
          </Disclosure>
          <div>
            <motion.button
              type="button"
              onClick={() => {
                setDetailsMounted(true);
                setDetailsOpen((value) => !value);
              }}
              aria-expanded={detailsOpen}
              aria-controls="menu-details-fields"
              whileTap={reduce ? undefined : press}
              transition={spring.snappy}
              className="flex min-h-12 w-full items-center justify-between gap-2.5 px-4 py-3 text-left text-body font-semibold text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
            >
              Your details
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
                  <div className="px-4 pb-3">
                    <p className="pb-2 text-subhead text-secondary-label">
                      {hasDetails ? "Edit your saved details" : "Add saved details"}
                    </p>
                    <DetailsForm profile={profile} onSave={onProfileChange} />
                  </div>
                )}
              </div>
            </div>
          </div>
          {onSettings && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onSettings();
              }}
              className="flex min-h-12 w-full items-center justify-between gap-2.5 px-4 py-3 text-left text-body font-semibold text-ink transition-colors duration-short ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Settings
              <ArrowRight aria-hidden className="size-4 shrink-0 text-ink-subtle" weight="bold" />
            </button>
          )}
          <Disclosure
            label="Help"
            triggerClassName="min-h-12 px-4 py-3 text-body font-semibold text-ink"
            contentClassName="flex flex-col gap-1 px-4"
          >
            {HELP_LINKS.filter((link) => link.label !== "Settings").map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="inline-flex min-h-11 items-center rounded-mini text-body text-ink underline-offset-4 [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                {link.label}
              </Link>
            ))}
          </Disclosure>
          {onReplayOnboarding && (
            <button
              type="button"
              onClick={onReplayOnboarding}
              className="flex min-h-12 w-full items-center px-4 py-3 text-left text-body font-semibold text-ink transition-colors duration-short ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Set comparison defaults
            </button>
          )}
          <div className="flex flex-col gap-2 px-4 py-3">
            <h3 className="text-subhead font-semibold text-secondary-label">Appearance</h3>
            <Segmented<ThemeMode>
              value={mode}
              onValueChange={setMode}
              label="Appearance"
              options={THEME_OPTIONS}
              className="self-start"
            />
          </div>
          <div className="px-4 py-3">
            <ReadingPreferences />
          </div>
        </div>
        <CreditLine />
      </div>
    </Sheet>
  );
}
