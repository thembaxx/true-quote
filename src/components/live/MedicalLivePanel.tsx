"use client";

import { useId, useMemo, useState } from "react";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import {
  DEFAULT_EVENT_MIX,
  annualShortfall,
  eventShare,
  searchMedical,
  searchMedicalYear,
} from "@/lib/engine/medical";
import { formatZar, toCents, toZar } from "@/lib/engine/money";
import { Slider } from "@/components/ui/Slider";
import { Stepper } from "@/components/ui/Stepper";
import { clamp } from "@/lib/numbers";
import type { Profile } from "@/lib/profile";
import { CatchCard, DetailCard, SelectedDetailShell } from "./DetailCard";
import { LiveOptionRow } from "./LiveOptionRow";
import { LockQuoteButton } from "./LockQuoteButton";
import { RiskBalance } from "./RiskBalance";
import { WhatIfControls } from "./WhatIfControls";
import { BudgetControl, budgetSubtitle } from "./BudgetControl";
import {
  draftNullableNumber,
  draftNumber,
  draftString,
  liveDraftKey,
  useScenarioDraft,
  useDeferredSnapshot,
  usePersistLiveDraft,
} from "./useLiveDraft";

export interface MedicalLiveInput {
  children: number;
  adults?: number;
  childAges?: number[];
  ageYears?: number;
  creditableCoverYears?: number;
  maxMonthlyBudgetZar?: number;
  gpVisitsPerYear?: number;
  specialistVisitsPerYear?: number;
  chronicMonthlyZar?: number;
  admissionsPerYear?: number;
}

const CHILD_MAX = 10;
const ADULT_MAX = 6;
const BUDGET_MIN = 500;
const BUDGET_MAX = 25000;
const SUGGESTED_BUDGET = 3000;
const CHRONIC_MAX = 25000;

/**
 * Recomputes medical premiums and cover gaps on the device as the sliders
 * move. Monthly mode prices with `searchMedical`; annual mode (a
 * planMedicalYear turn) prices the whole year with `searchMedicalYear`, so
 * the hero figure is the annual total. Every input the turn was priced with
 * is carried through: adults, child ages and the late-joiner inputs pass to
 * the engines and into the lock evidence unchanged.
 */
export function MedicalLivePanel({
  initial,
  profile,
  turnId,
  verified = true,
  annual = false,
}: {
  initial: MedicalLiveInput;
  profile: Profile;
  turnId?: string | null;
  verified?: boolean;
  annual?: boolean;
}) {
  const draftKey = liveDraftKey(turnId, "medical");
  const draft = useScenarioDraft(draftKey);
  const [children, setChildren] = useState(() =>
    draftNumber(draft, "children", clamp(initial.children, 0, CHILD_MAX), 0, CHILD_MAX),
  );
  const [adults, setAdults] = useState(() =>
    draftNumber(draft, "adults", clamp(initial.adults ?? 1, 1, ADULT_MAX), 1, ADULT_MAX),
  );
  const [budget, setBudget] = useState<number | null>(() =>
    draftNullableNumber(
      draft,
      "budget",
      initial.maxMonthlyBudgetZar === undefined
        ? null
        : clamp(initial.maxMonthlyBudgetZar, BUDGET_MIN, BUDGET_MAX),
      BUDGET_MIN,
      BUDGET_MAX,
    ),
  );
  const [gpVisits, setGpVisits] = useState(() =>
    draftNumber(
      draft,
      "gpVisits",
      clamp(initial.gpVisitsPerYear ?? DEFAULT_EVENT_MIX.gpVisitsPerYear, 0, 24),
      0,
      24,
    ),
  );
  const [specialistVisits, setSpecialistVisits] = useState(() =>
    draftNumber(
      draft,
      "specialistVisits",
      clamp(initial.specialistVisitsPerYear ?? DEFAULT_EVENT_MIX.specialistVisitsPerYear, 0, 12),
      0,
      12,
    ),
  );
  const chronicInitial =
    initial.chronicMonthlyZar ??
    (profile.chronicMonthlyZar > 0
      ? profile.chronicMonthlyZar
      : DEFAULT_EVENT_MIX.chronicMonthlyZar);
  const [chronicZar, setChronicZar] = useState(() =>
    draftNumber(draft, "chronicZar", clamp(chronicInitial, 0, CHRONIC_MAX), 0, CHRONIC_MAX),
  );
  // Carried from the turn, not slider-tuned: admissions enter the annual
  // gap only when the person stated an expectation, and the panel must not
  // silently drop it from the lock evidence.
  const [admissionsPerYear] = useState(
    clamp(initial.admissionsPerYear ?? DEFAULT_EVENT_MIX.admissionsPerYear, 0, 5),
  );
  const [selectedId, setSelectedId] = useState<string | null>(() =>
    draftString(draft, "selectedId", null),
  );
  const selectionId = useId();
  usePersistLiveDraft(draftKey, {
    children,
    adults,
    budget,
    gpVisits,
    specialistVisits,
    chronicZar,
    selectedId,
  });

  const changed =
    children !== clamp(initial.children, 0, CHILD_MAX) ||
    adults !== clamp(initial.adults ?? 1, 1, ADULT_MAX) ||
    budget !==
      (initial.maxMonthlyBudgetZar === undefined
        ? null
        : clamp(initial.maxMonthlyBudgetZar, BUDGET_MIN, BUDGET_MAX)) ||
    gpVisits !== clamp(initial.gpVisitsPerYear ?? DEFAULT_EVENT_MIX.gpVisitsPerYear, 0, 24) ||
    specialistVisits !==
      clamp(initial.specialistVisitsPerYear ?? DEFAULT_EVENT_MIX.specialistVisitsPerYear, 0, 12) ||
    chronicZar !== clamp(chronicInitial, 0, CHRONIC_MAX) ||
    selectedId !== null;

  const reset = () => {
    setChildren(clamp(initial.children, 0, CHILD_MAX));
    setAdults(clamp(initial.adults ?? 1, 1, ADULT_MAX));
    setBudget(
      initial.maxMonthlyBudgetZar === undefined
        ? null
        : clamp(initial.maxMonthlyBudgetZar, BUDGET_MIN, BUDGET_MAX),
    );
    setGpVisits(clamp(initial.gpVisitsPerYear ?? DEFAULT_EVENT_MIX.gpVisitsPerYear, 0, 24));
    setSpecialistVisits(
      clamp(initial.specialistVisitsPerYear ?? DEFAULT_EVENT_MIX.specialistVisitsPerYear, 0, 12),
    );
    setChronicZar(clamp(chronicInitial, 0, CHRONIC_MAX));
    setSelectedId(null);
  };

  const mix = useMemo(
    () => ({
      gpVisitsPerYear: gpVisits,
      specialistVisitsPerYear: specialistVisits,
      chronicMonthlyZar: chronicZar,
      admissionsPerYear,
    }),
    [gpVisits, specialistVisits, chronicZar, admissionsPerYear],
  );

  const household = useMemo(
    () => ({
      children,
      adults,
      ...(initial.childAges && initial.childAges.length === children
        ? { childAges: initial.childAges }
        : {}),
      ...(initial.ageYears !== undefined ? { ageYears: initial.ageYears } : {}),
      ...(initial.creditableCoverYears !== undefined
        ? { creditableCoverYears: initial.creditableCoverYears }
        : {}),
      ...(budget === null ? {} : { maxMonthlyBudgetZar: budget }),
    }),
    [children, adults, budget, initial.childAges, initial.ageYears, initial.creditableCoverYears],
  );

  // The sliders and steppers bind the immediate state above, so the thumb
  // and readout track the finger; the engines run on deferred copies via
  // the shared snapshot helper, so a scrub re-renders cheaply per tick and
  // the (heavier) plan search settles in a background render. Everything
  // derived from the search — selected plan, summary figures, caption and
  // lock evidence — reads the deferred pair, so a figure on screen always
  // matches the inputs that priced it; the lock action additionally
  // disables while a settle is pending.
  const { snapshot: deferredHousehold, pending: householdPending } = useDeferredSnapshot(household);
  const { snapshot: deferredMix, pending: mixPending } = useDeferredSnapshot(mix);
  const pending = householdPending || mixPending;

  // Only the mode on screen runs its engine: monthly mode previously paid
  // for the full-year search on every tick (and vice versa) for figures
  // that mode never displays.
  const monthlyOptions = useMemo(
    () => (annual ? [] : searchMedical(deferredHousehold).options),
    [annual, deferredHousehold],
  );
  const yearly = useMemo(
    () => (annual ? searchMedicalYear({ ...deferredHousehold, ...deferredMix }) : null),
    [annual, deferredHousehold, deferredMix],
  );

  const options = annual ? (yearly?.options ?? []) : monthlyOptions;
  const selected = options.find((option) => option.planId === selectedId) ?? options[0];
  const plan = MEDICAL_PLANS.find((item) => item.id === selected?.planId);
  const yearlyById = useMemo(
    () => new Map((yearly?.options ?? []).map((option) => [option.planId, option])),
    [yearly],
  );
  const yearlySelected = selected ? yearlyById.get(selected.planId) : undefined;

  const selectedMonthly: number | undefined = selected?.monthlyPremiumZar;
  const annualPremiumZar = annual
    ? (yearlySelected?.annualPremiumZar ?? 0)
    : selectedMonthly !== undefined
      ? toZar(toCents(selectedMonthly) * 12)
      : 0;
  const annualCareZar = annual
    ? (yearlySelected?.annualShortfallZar ?? 0)
    : plan
      ? annualShortfall(plan, deferredMix)
      : 0;
  const annualTotalZar = yearlySelected?.annualTotalZar ?? annualPremiumZar + annualCareZar;

  // Lock evidence is the deferred snapshot the figures were priced with,
  // never the half-scrubbed immediate state.
  const lockInputs: Record<string, unknown> = { ...deferredHousehold, ...deferredMix };

  return (
    <div className="flex flex-col gap-4" aria-busy={pending}>
      {pending && (
        <p role="status" className="sr-only">
          Updating figures
        </p>
      )}
      <WhatIfControls
        pending={pending}
        changed={changed}
        summary={
          plan && selected ? (
            <>
              <span className="font-medium text-ink">
                {plan.scheme} {plan.plan}
              </span>
              <span className="text-ink-subtle">, </span>
              {annual ? (
                <>
                  <span className="figure text-ink">{formatZar(annualTotalZar)}</span>
                  <span className="text-ink-subtle"> / year, </span>
                  <span className="whitespace-nowrap text-ink-subtle">
                    {formatZar(selectedMonthly ?? 0)} a month
                  </span>
                </>
              ) : (
                <>
                  <span className="figure text-ink">{formatZar(selectedMonthly ?? 0)}</span>
                  <span className="text-ink-subtle"> / mo</span>
                  <span className="text-ink-subtle">, </span>
                  <span className="figure text-catch">{formatZar(annualCareZar)}</span>
                  <span className="whitespace-nowrap text-ink-subtle"> a year out-of-pocket</span>
                </>
              )}
            </>
          ) : null
        }
        onReset={reset}
      >
        <Stepper
          label="Adults"
          value={adults}
          min={1}
          max={ADULT_MAX}
          onChange={setAdults}
          format={(value) => (value === 1 ? "1 adult" : `${value} adults`)}
        />
        <Stepper
          label="Children"
          value={children}
          min={0}
          max={CHILD_MAX}
          onChange={setChildren}
          format={(value) => (value === 1 ? "1 child" : `${value} children`)}
        />
        <BudgetControl
          budget={budget}
          onChange={setBudget}
          min={BUDGET_MIN}
          max={BUDGET_MAX}
          step={100}
          suggested={SUGGESTED_BUDGET}
        />
        <Stepper
          label="GP visits a year"
          value={gpVisits}
          min={0}
          max={24}
          onChange={setGpVisits}
          format={(value) => `${value}`}
        />
        <Stepper
          label="Specialist visits a year"
          value={specialistVisits}
          min={0}
          max={12}
          onChange={setSpecialistVisits}
          format={(value) => `${value}`}
        />
        <Slider
          label="Chronic medication a month"
          value={chronicZar}
          min={0}
          max={CHRONIC_MAX}
          step={50}
          onChange={setChronicZar}
          format={formatZar}
          numeric
        />
      </WhatIfControls>

      {plan && selected && (
        <RiskBalance
          title="Premium vs out-of-pocket"
          left={{ label: "Annual premium", amountZar: annualPremiumZar }}
          right={{ label: "Expected out-of-pocket, year", amountZar: annualCareZar }}
          caption={`Assumes ${deferredMix.gpVisitsPerYear} GP visits, ${deferredMix.specialistVisitsPerYear} specialist visits and ${formatZar(deferredMix.chronicMonthlyZar)} of chronic medication a month. The premium is payable whether or not you claim.`}
        />
      )}

      <div className="flex flex-col gap-2">
        {options.map((option) => (
          <LiveOptionRow
            key={option.planId}
            title={`${option.scheme} ${option.plan}`}
            subtitle={budgetSubtitle(option.withinBudget)}
            amount={formatZar(
              annual
                ? (yearlyById.get(option.planId)?.annualTotalZar ?? option.monthlyPremiumZar * 12)
                : option.monthlyPremiumZar,
            )}
            amountNote={annual ? "a year" : "a month"}
            selected={option.planId === selected?.planId}
            selectionId={selectionId}
            onSelect={() => setSelectedId(option.planId)}
            provider={option.scheme}
          />
        ))}
      </div>

      {plan && selected && (
        <>
          <SelectedDetailShell>
            <CatchCard text={selected.finePrintCatch} />
            <DetailCard
              rows={[
                {
                  label: "Expected co-payment",
                  value: formatZar(eventShare(plan, "gp_visit")),
                  warn: true,
                  hint: "Your share of a R750 GP visit at the scheme rate.",
                },
                {
                  label: "Network hospitals",
                  value: "Not yet available",
                  hint: "Networks change often and differ by province. Check the scheme's own hospital list.",
                },
              ]}
            />
          </SelectedDetailShell>
          <div>
            <LockQuoteButton
              productId={selected.planId}
              category="medical"
              provider={selected.scheme}
              name={selected.plan}
              monthlyZar={selectedMonthly ?? 0}
              inputs={lockInputs}
              finePrintCatch={selected.finePrintCatch}
              riskLabel="Expected out-of-pocket, year"
              riskZar={annualCareZar}
              turnId={turnId}
              disabled={!verified || pending}
            />
          </div>
        </>
      )}
    </div>
  );
}
