"use client";

import { useState } from "react";
import { CaretDown, FadersHorizontal } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { Slider } from "@/components/ui/Slider";
import { Switch } from "@/components/ui/Switch";
import { PROVINCES, profileSummary, type Profile } from "@/lib/profile";
import { formatZar } from "@/lib/engine/money";

const CHRONIC_MAX = 5000;
const EASE = [0.32, 0.72, 0, 1] as const;

/** Optional intake fields. They change the caveats and the live shortfall, never a rate table. */
export function ProfilePanel({
  profile,
  onChange,
}: {
  profile: Profile;
  onChange: (next: Profile) => void;
}) {
  const [open, setOpen] = useState(false);

  const set = (patch: Partial<Profile>) => onChange({ ...profile, ...patch });

  return (
    <section
      aria-label="Your details"
      className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface/65"
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="profile-fields"
        className="group/details flex min-h-12 w-full items-center justify-between gap-3 px-3.5 text-left transition-colors duration-150 ease-ui hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <span
            aria-hidden
            className="grid size-7 shrink-0 place-items-center rounded-md border border-accent/25 bg-accent-soft/70 text-accent transition-transform duration-200 ease-ui group-hover/details:-rotate-3"
          >
            <FadersHorizontal className="size-3.5" />
          </span>
          <span className="shrink-0 text-control font-semibold text-ink">Your details</span>
          <span className="truncate text-caption text-ink-muted">{profileSummary(profile)}</span>
        </span>
        <motion.span
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: 0.22, ease: EASE }}
          className="shrink-0 text-ink-subtle"
        >
          <CaretDown className="size-4" aria-hidden />
        </motion.span>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="fields"
            id="profile-fields"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.24, ease: EASE }}
            className="overflow-hidden"
          >
            <div className="flex flex-col gap-5 border-t border-line px-4 py-5">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="profile-location" className="text-meta text-ink-muted">
                  Location
                </label>
                <div className="relative">
                  <select
                    id="profile-location"
                    value={profile.location}
                    onChange={(event) => set({ location: event.target.value })}
                    className="min-h-11 w-full appearance-none rounded-control border border-line bg-surface px-3 pr-10 text-field text-ink transition-[border-color,box-shadow] duration-150 ease-ui hover:border-ink/25 focus:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    <option value="">Not set</option>
                    {PROVINCES.map((province) => (
                      <option key={province} value={province}>
                        {province}
                      </option>
                    ))}
                  </select>
                  <CaretDown
                    aria-hidden
                    className="pointer-events-none absolute right-3.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-subtle"
                  />
                </div>
                <p className="text-meta text-ink-subtle">
                  Used for hospital and provider network notes. It never changes premiums.
                </p>
              </div>

              <Switch
                checked={profile.selfEmployed}
                onChange={(selfEmployed) => set({ selfEmployed })}
                label="I am self-employed"
                description="We add the affordability caveat lenders apply."
              />

              <Slider
                label="Chronic medication a month"
                value={profile.chronicMonthlyZar}
                min={0}
                max={CHRONIC_MAX}
                step={50}
                onChange={(value) => set({ chronicMonthlyZar: value })}
                format={(value) => (value === 0 ? "None" : formatZar(value))}
                hint="Used to work out what a scheme would leave you to pay each month."
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
