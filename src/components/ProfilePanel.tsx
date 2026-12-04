"use client";

import { useState } from "react";
import { CaretDown, FadersHorizontal } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { Slider } from "@/components/ui/Slider";
import { PROVINCES, type Profile } from "@/lib/profile";
import { formatZar } from "@/lib/engine/money";

const CHRONIC_MAX = 5000;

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
    <section aria-label="Your details" className="flex flex-col gap-3">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="inline-flex min-h-11 w-fit items-center gap-2 rounded-lg border border-line bg-surface px-4 text-sm font-medium text-ink transition-colors hover:border-accent/60 focus-visible:outline-2 focus-visible:outline-accent"
      >
        <FadersHorizontal className="size-4 text-accent" aria-hidden />
        Your details
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.18, ease: "easeOut" }}>
          <CaretDown className="size-4 text-ink-subtle" aria-hidden />
        </motion.span>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="fields"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: [0.32, 0.72, 0, 1] }}
            className="overflow-hidden"
          >
            <div className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="profile-location" className="text-sm text-ink-muted">
                  Location
                </label>
                <select
                  id="profile-location"
                  value={profile.location}
                  onChange={(event) => set({ location: event.target.value })}
                  className="min-h-11 rounded-lg border border-line bg-surface px-3 text-base text-ink focus-visible:outline-2 focus-visible:outline-accent"
                >
                  <option value="">Not set</option>
                  {PROVINCES.map((province) => (
                    <option key={province} value={province}>
                      {province}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-ink-subtle">
                  Used for hospital and provider network notes. It does not change premiums.
                </p>
              </div>

              <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-ink-muted">
                <input
                  type="checkbox"
                  checked={profile.selfEmployed}
                  onChange={(event) => set({ selfEmployed: event.target.checked })}
                  className="size-4 accent-accent"
                />
                I am self-employed
              </label>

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
