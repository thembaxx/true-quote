"use client";

import { Stepper } from "@/components/ui/Stepper";
import { MAX_GP_VISITS } from "@/lib/engine/explore";
import { medicalYearSearchSchema } from "@/lib/inputs";
import { offerSeriesLabel } from "@/lib/gp-comparison";
import type { InlineOffer } from "@/lib/inline-result";
import { productSource } from "@/lib/categories";
import { useOfferDetail } from "./offer-detail-context";

const MAX_ANNUAL_GP = Math.min(
  MAX_GP_VISITS,
  medicalYearSearchSchema.shape.gpVisitsPerYear.unwrap().maxValue ?? MAX_GP_VISITS,
);
export const MAX_SPECIALIST_VISITS =
  medicalYearSearchSchema.shape.specialistVisitsPerYear.unwrap().maxValue ?? 12;

/** The complete event mix a year rerun declares. Nothing is read from chat text. */
export interface GpAnnualCare {
  visits: number;
  specialistVisits: number;
  chronicMonthlyZar: number;
  admissionsPerYear: number;
}

/**
 * One pair vocabulary for the inline preview, the card deck and the compact
 * answer summary. A pair is an ordered set of two different catalog ids; an
 * incomplete choice is never silently filled with the selected card.
 */
export function GpPairPicker({
  offers,
  ids,
  onChange,
  legend = "Plans to compare",
  disabled = false,
}: {
  offers: readonly InlineOffer[];
  ids: readonly [string, string];
  onChange: (ids: [string, string]) => void;
  legend?: string;
  disabled?: boolean;
}) {
  const { openOffer } = useOfferDetail();
  return (
    <fieldset
      className="grid min-w-0 gap-2 text-body"
      data-gp-pair=""
      aria-label={legend}
      disabled={disabled}
    >
      <legend className="sr-only">{legend}</legend>
      {ids.map((id, index) => {
        const selected = offers.find((offer) => offer.productId === id);
        return (
          <label key={index} className="min-w-0">
            Plan {index + 1}
            <select
              aria-label={`GP plan ${index + 1}`}
              value={selected ? id : ""}
              className="block min-h-11 w-full rounded-input bg-shell px-2 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              onChange={(event) => {
                const next: [string, string] = [ids[0], ids[1]];
                next[index] = event.target.value;
                onChange(next);
              }}
            >
              <option value="" disabled>
                Choose a plan
              </option>
              {offers
                .filter((offer) => offer.productId !== ids[1 - index])
                .map((offer) => (
                  <option key={offer.productId} value={offer.productId}>
                    {offerSeriesLabel(offer)}
                  </option>
                ))}
            </select>
            {selected && (
              <button
                type="button"
                onClick={() =>
                  openOffer({
                    ...selected,
                    source: productSource(selected.category, selected.productId),
                    sharedMorph: false,
                    instant: true,
                  })
                }
                className="mt-1 inline-flex min-h-11 items-center rounded-mini text-subhead font-semibold text-accent underline-offset-4 [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                View plan conditions
              </button>
            )}
          </label>
        );
      })}
    </fieldset>
  );
}

/**
 * All views use these exact counts, limits and labels. The read-only summary
 * deliberately describes the same mix as the editor, rather than replacing
 * specialist/chronic/admission counts with a sentence the reader cannot check.
 */
export function GpAnnualCounts({
  care,
  onChange,
  onlyGp = false,
  disabled = false,
}: {
  care: GpAnnualCare;
  onChange?: (care: GpAnnualCare) => void;
  onlyGp?: boolean;
  disabled?: boolean;
}) {
  const update = (field: keyof GpAnnualCare, value: number) => {
    if (!disabled && onChange) onChange({ ...care, [field]: value });
  };
  return (
    <div className="space-y-2" data-gp-counts="" role="group" aria-label="Yearly care counts">
      {!onlyGp ? <p className="text-body-2 text-ink-muted">Events a year, per person:</p> : null}
      <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
        <Stepper
          label="GP visits a year"
          inputLabel="GP visits per year"
          inline
          min={0}
          max={MAX_ANNUAL_GP}
          disabled={disabled}
          value={care.visits}
          onChange={(value) => update("visits", value)}
        />
        {!onlyGp ? (
          <Stepper
            label="Specialist visits a year"
            inputLabel="Specialist visits per year"
            inline
            min={0}
            max={MAX_SPECIALIST_VISITS}
            disabled={disabled}
            value={care.specialistVisits}
            onChange={(value) => update("specialistVisits", value)}
          />
        ) : null}
      </div>
      {!onlyGp ? (
        <dl className="flex flex-wrap gap-x-4 gap-y-1 text-body-2 text-ink-muted">
          <div className="flex gap-1">
            <dt>Chronic medicine</dt>
            <dd className="text-ink">R{care.chronicMonthlyZar} a month</dd>
          </div>
          <div className="flex gap-1">
            <dt>Hospital admissions</dt>
            <dd className="text-ink">{care.admissionsPerYear} a year</dd>
          </div>
        </dl>
      ) : null}
    </div>
  );
}

export function GpCountSummary({ care, as = "p" }: { care: GpAnnualCare; as?: "p" | "span" }) {
  const Tag = as;
  return (
    <Tag className="text-body-2 text-ink-muted" data-gp-count-summary="">
      Per person each year: {care.visits} GP visits, {care.specialistVisits} specialist visits, R
      {care.chronicMonthlyZar} chronic medicine a month, {care.admissionsPerYear} hospital
      admissions.
    </Tag>
  );
}
