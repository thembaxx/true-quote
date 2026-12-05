"use client";

import { useId } from "react";
import { CaretDown, Plus } from "@phosphor-icons/react";
import { Slider } from "@/components/ui/Slider";
import { Toggle } from "@/components/ui/Toggle";
import { PROVINCES, type Profile } from "@/lib/profile";
import { formatZar } from "@/lib/engine/money";

const CHRONIC_MAX = 5_000;

/**
 * Optional intake fields. They change the caveats and the live shortfall,
 * never a rate table. Rendered inside the details sheet.
 */
export function ProfileFields({
  profile,
  onChange,
}: {
  profile: Profile;
  onChange: (next: Profile) => void;
}) {
  const locationId = useId();

  const set = (patch: Partial<Profile>) => onChange({ ...profile, ...patch });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <label htmlFor={locationId} className="text-footnote font-medium text-ink">
          Province
        </label>
        <div className="relative">
          <select
            id={locationId}
            value={profile.location}
            onChange={(event) => set({ location: event.target.value })}
            className="min-h-12 w-full appearance-none rounded-input border border-edge bg-surface px-4 pr-11 text-field text-ink transition-[border-color,box-shadow] duration-short ease-ui hover:border-ink-subtle focus:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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
            className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2 text-ink-subtle"
          />
        </div>
        <p className="text-caption text-ink-muted">
          Used for network and provincial notes only. It never changes a rate.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-footnote font-medium text-ink">Employment</span>
        <Toggle
          checked={profile.selfEmployed}
          onChange={(next) => set({ selfEmployed: next })}
          label="Self-employed"
          description="Lenders may ask for more income proof."
          trailing={profile.selfEmployed ? "Yes" : "No"}
        />
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-footnote font-medium text-ink">Chronic medication</span>
        <Slider
          label="Household spend each month"
          value={profile.chronicMonthlyZar}
          min={0}
          max={CHRONIC_MAX}
          step={50}
          onChange={(value) => set({ chronicMonthlyZar: value })}
          format={(value) => (value === 0 ? "None" : formatZar(value))}
          hint="Only used to estimate the care gap on a medical comparison."
        />
      </div>

      <p className="flex items-start gap-2 text-caption leading-relaxed text-ink-muted">
        <Plus aria-hidden className="mt-0.5 size-3.5 shrink-0" weight="bold" />
        Nothing here is required to compare. Details travel with the question, never with a phone number.
      </p>
    </div>
  );
}