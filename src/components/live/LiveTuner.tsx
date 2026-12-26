"use client";

import "@/lib/zod-jitless";
import { useRef, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { isToolUIPart, type UIMessage } from "ai";
import { CaretDown } from "@phosphor-icons/react/dist/csr/CaretDown";
import { SlidersHorizontal } from "@phosphor-icons/react/dist/csr/SlidersHorizontal";
import { AnimatePresence, motion } from "motion/react";
import { press, spring } from "@/lib/motion";
import dynamic from "next/dynamic";
import { z } from "zod";
import type { Profile } from "@/lib/profile";
import { ScenarioContext } from "./useLiveDraft";
import { Segmented } from "@/components/ui/Segmented";
import { Sheet } from "@/components/ui/Sheet";
import { WhatIfStickySummaryContext } from "./WhatIfControls";
import { Skeleton } from "@/components/ui/Skeleton";
import type { MedicalLiveInput } from "./MedicalLivePanel";
import type { InsuranceLiveInput } from "./InsuranceLivePanel";
import type { CreditLiveInput } from "./CreditLivePanel";
import type { HouseholdLiveInput } from "./HouseholdLivePanel";
import type { CreditCardLiveInput } from "./CreditCardLivePanel";
import type { CreditCardLimitLiveInput } from "./CreditCardLimitLivePanel";
import type { HomeLoanLiveInput } from "./HomeLoanLivePanel";
import type { SimulateLiveInput } from "./SimulateLivePanel";

/**
 * Reserved-height placeholder while a panel's chunk loads, sized to the
 * real panel it stands in for (measured 15 Dec 2026): the selected-plan
 * summary block (72px), then the controls in the same grid the shell
 * wraps them in (1 col mobile, 2 at sm, 3 at md). Cell kinds mirror the
 * real control anatomy — stepper rows 68px mobile / 98px in a grid cell,
 * the chronic-medication amount+slider cell (74px mobile / 146px grid
 * cell), the budget switch row (98px), plain sliders — so the sheet or
 * inline slot does not jump when the panel lands. `cells` is per panel
 * type: each misses its real control count by the generic 3-row
 * fallback (medical is 5 steppers + the budget switch; the sheet
 * measured 729px loaded against 353px for the old fallback).
 */
type PanelCell = "stepper" | "sliderinput" | "slider" | "switch" | "select";

function PanelCellSkeleton({ kind }: { kind: PanelCell }) {
  if (kind === "switch") {
    return (
      <div className="flex min-h-[98px] items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-3 w-44 max-w-full" />
          <Skeleton className="h-3 w-36" />
          <Skeleton className="h-3 w-24" />
        </div>
        <Skeleton className="h-7 w-12 shrink-0 rounded-full" />
      </div>
    );
  }
  if (kind === "select") {
    return (
      <div className="flex flex-col gap-1">
        <Skeleton className="h-3 w-36" />
        <Skeleton className="mt-1 h-11 w-full rounded-control" />
      </div>
    );
  }
  if (kind === "slider") {
    return (
      <div className="flex flex-col gap-1">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-5 w-20" />
        <div className="flex h-11 items-center">
          <Skeleton className="h-1.5 w-full rounded-full" />
        </div>
      </div>
    );
  }
  if (kind === "sliderinput") {
    // Chronic-medication cell: amount input + slider (74px mobile,
    // 146px as a desktop grid cell with min/max labels).
    return (
      <div className="flex min-h-[74px] flex-col gap-1 sm:min-h-[146px]">
        <Skeleton className="h-3 w-36" />
        <div className="mt-1 flex items-center gap-2">
          <Skeleton className="h-11 w-28 rounded-control" />
          <Skeleton className="h-1.5 flex-1 rounded-full" />
        </div>
        <div className="mt-1 hidden justify-between sm:flex">
          <Skeleton className="h-3 w-10" />
          <Skeleton className="h-3 w-12" />
        </div>
      </div>
    );
  }
  return (
    <div className="flex min-h-[68px] flex-col gap-1 sm:min-h-[98px]">
      <Skeleton className="h-3 w-24" />
      <div className="flex items-center justify-between">
        <Skeleton className="h-11 w-14 rounded-control" />
        <Skeleton className="h-6 w-8" />
        <Skeleton className="h-11 w-14 rounded-control" />
      </div>
    </div>
  );
}

function LivePanelLoading({ cells }: { cells: PanelCell[] }) {
  return (
    <div
      role="status"
      aria-label="Loading adjustment controls"
      className="flex flex-col gap-4 rounded-card border border-line/60 bg-shell p-4 sm:p-5"
    >
      <span className="sr-only">Loading adjustment controls</span>
      <div className="flex items-start justify-between gap-3 sm:border-b sm:border-line/60 sm:pb-3">
        <div className="flex flex-col gap-1">
          <Skeleton className="h-5 w-44 md:w-80" />
          <Skeleton className="h-5 w-32 md:hidden" />
          <Skeleton className="h-5 w-28 md:hidden" />
        </div>
        <Skeleton className="h-6 w-14 shrink-0" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
        {cells.map((kind, i) => (
          <PanelCellSkeleton key={i} kind={kind} />
        ))}
      </div>
      {/* Below the controls the sheet panel carries a results block
          (~88px incl. gap, measured); inline desktop panels leave the
          chart outside the panel, so this reserves mobile only. */}
      <div className="flex min-h-[72px] flex-col gap-2 sm:hidden">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-3/4" />
      </div>
    </div>
  );
}

/** Real control anatomy per panel (measured labels, 15 Dec 2026). */
const MEDICAL_CELLS: PanelCell[] = [
  "stepper",
  "stepper",
  "switch",
  "stepper",
  "stepper",
  "sliderinput",
];
const SLIDER_PAIR: PanelCell[] = ["slider", "slider"];

/**
 * Panels load on first use: each pulls its engine and rate tables, which
 * the desk's first paint should not pay for on a low-end phone. Types stay
 * static (erased at runtime); the code splits per panel.
 */
const MedicalLivePanel = dynamic(
  () => import("./MedicalLivePanel").then((m) => m.MedicalLivePanel),
  { ssr: false, loading: () => <LivePanelLoading cells={MEDICAL_CELLS} /> },
);
const InsuranceLivePanel = dynamic(
  () => import("./InsuranceLivePanel").then((m) => m.InsuranceLivePanel),
  { ssr: false, loading: () => <LivePanelLoading cells={SLIDER_PAIR} /> },
);
const CreditLivePanel = dynamic(() => import("./CreditLivePanel").then((m) => m.CreditLivePanel), {
  ssr: false,
  loading: () => <LivePanelLoading cells={SLIDER_PAIR} />,
});
const HouseholdLivePanel = dynamic(
  () => import("./HouseholdLivePanel").then((m) => m.HouseholdLivePanel),
  { ssr: false, loading: () => <LivePanelLoading cells={MEDICAL_CELLS} /> },
);
const CreditCardLivePanel = dynamic(
  () => import("./CreditCardLivePanel").then((m) => m.CreditCardLivePanel),
  { ssr: false, loading: () => <LivePanelLoading cells={SLIDER_PAIR} /> },
);
const CreditCardLimitLivePanel = dynamic(
  () => import("./CreditCardLimitLivePanel").then((m) => m.CreditCardLimitLivePanel),
  { ssr: false, loading: () => <LivePanelLoading cells={["slider"]} /> },
);
const HomeLoanLivePanel = dynamic(
  () => import("./HomeLoanLivePanel").then((m) => m.HomeLoanLivePanel),
  { ssr: false, loading: () => <LivePanelLoading cells={SLIDER_PAIR} /> },
);
const SimulateLivePanel = dynamic(
  () => import("./SimulateLivePanel").then((m) => m.SimulateLivePanel),
  { ssr: false, loading: () => <LivePanelLoading cells={["select"]} /> },
);

const medicalInput = z.object({
  children: z.number(),
  adults: z.number().optional(),
  childAges: z.array(z.number()).optional(),
  ageYears: z.number().optional(),
  creditableCoverYears: z.number().optional(),
  maxMonthlyBudgetZar: z.number().optional(),
  gpVisitsPerYear: z.number().optional(),
  specialistVisitsPerYear: z.number().optional(),
  chronicMonthlyZar: z.number().optional(),
  admissionsPerYear: z.number().optional(),
});

const householdInput = z.object({
  children: z.number(),
  adults: z.number().optional(),
  monthlyBudgetZar: z.number(),
  gpVisitsPerYear: z.number().optional(),
  specialistVisitsPerYear: z.number().optional(),
  chronicMonthlyZar: z.number().optional(),
  admissionsPerYear: z.number().optional(),
  insurance: z
    .object({
      product: z.enum(["car", "building", "contents", "life", "phone"]),
      sumInsuredZar: z.number(),
      ageYears: z.number(),
    })
    .optional(),
  loan: z.object({ principalZar: z.number(), termMonths: z.number() }).optional(),
});

const insuranceInput = z.object({
  product: z.enum(["car", "building", "contents", "life", "phone"]),
  sumInsuredZar: z.number(),
  ageYears: z.number().optional(),
  maxMonthlyBudgetZar: z.number().optional(),
});

const creditInput = z.object({
  principalZar: z.number(),
  termMonths: z.number(),
  monthlyBudgetZar: z.number().optional(),
});

const creditCardInput = z.object({
  balanceZar: z.number(),
  monthlyPaymentZar: z.number(),
  monthlyBudgetZar: z.number().optional(),
});

const creditCardLimitInput = z.object({
  desiredLimitZar: z.number(),
});

const homeLoanInput = z.object({
  principalZar: z.number(),
  termMonths: z.number(),
  monthlyBudgetZar: z.number().optional(),
});

const simulateInput = z.object({
  planId: z.string(),
  scenario: z.enum([
    "gp_visit",
    "specialist",
    "day_surgery",
    "hospital_admission",
    "chronic_medication",
  ]),
});

type LiveInput =
  | { kind: "medical"; value: MedicalLiveInput }
  | { kind: "medicalYear"; value: MedicalLiveInput }
  | { kind: "household"; value: HouseholdLiveInput }
  | { kind: "insurance"; value: InsuranceLiveInput }
  | { kind: "credit"; value: CreditLiveInput }
  | { kind: "creditCard"; value: CreditCardLiveInput }
  | { kind: "creditCardLimit"; value: CreditCardLimitLiveInput }
  | { kind: "homeLoan"; value: HomeLoanLiveInput }
  | { kind: "simulate"; value: SimulateLiveInput };

/** Reads the inputs of a tool call in this turn. The live panel recomputes from them on the device. */
function readInput(message: UIMessage): LiveInput | null {
  for (const part of message.parts) {
    if (!isToolUIPart(part)) continue;
    const input = part.input;

    if (part.type === "tool-searchMedicalPlans") {
      const parsed = medicalInput.safeParse(input);
      if (parsed.success) return { kind: "medical", value: parsed.data };
    }
    if (part.type === "tool-planMedicalYear") {
      const parsed = medicalInput.safeParse(input);
      if (parsed.success) return { kind: "medicalYear", value: parsed.data };
    }
    if (part.type === "tool-planHousehold") {
      const parsed = householdInput.safeParse(input);
      if (parsed.success) return { kind: "household", value: parsed.data };
    }
    if (part.type === "tool-searchInsuranceQuotes") {
      const parsed = insuranceInput.safeParse(input);
      if (parsed.success) return { kind: "insurance", value: parsed.data };
    }
    if (part.type === "tool-calculateCreditOptions") {
      const parsed = creditInput.safeParse(input);
      if (parsed.success) return { kind: "credit", value: parsed.data };
    }
    if (part.type === "tool-calculateCreditCardOptions") {
      const parsed = creditCardInput.safeParse(input);
      if (parsed.success) return { kind: "creditCard", value: parsed.data };
    }
    if (part.type === "tool-searchCreditCards") {
      const parsed = creditCardLimitInput.safeParse(input);
      if (parsed.success) return { kind: "creditCardLimit", value: parsed.data };
    }
    if (part.type === "tool-calculateHomeLoanOptions") {
      const parsed = homeLoanInput.safeParse(input);
      if (parsed.success) return { kind: "homeLoan", value: parsed.data };
    }
    if (part.type === "tool-simulateOutOfPocket") {
      const parsed = simulateInput.safeParse(input);
      if (parsed.success) return { kind: "simulate", value: parsed.data };
    }
  }
  return null;
}

/** True when this turn has inputs the live panels can recompute from. */
export function hasTunableInput(message: UIMessage): boolean {
  return readInput(message) !== null;
}

/**
 * How many controls the panel for these inputs actually exposes, so the
 * entry copy can state the effort honestly instead of implying one slider
 * (flexibility P3). Counts mirror the panels' Slider/Stepper/Segmented
 * controls; household adds one for insurance cover and two for a loan
 * only when those parts are priced.
 */
export function tuningControlCount(input: LiveInput): number {
  switch (input.kind) {
    case "medical":
    case "medicalYear":
      return 5;
    case "household":
      return 6 + (input.value.insurance ? 1 : 0) + (input.value.loan ? 2 : 0);
    case "creditCardLimit":
    case "simulate":
      return 1;
    default:
      return 2;
  }
}

function Panel(props: React.ComponentProps<typeof ScenarioPanel>) {
  const [active, setActive] = useState<"a" | "b">("a");
  const [seed, setSeed] = useState<Record<string, unknown>>();
  const drafts = useRef<Partial<Record<"a" | "b", Record<string, unknown>>>>({});
  const [otherEstimate, setOtherEstimate] = useState<React.ReactNode>(null);
  const estimate = useRef<React.ReactNode>(null);
  const context = useMemo(
    () => ({
      seed,
      temporary: active === "b",
      remember(summary: React.ReactNode) {
        estimate.current = summary;
      },
      capture(values: Record<string, unknown>) {
        drafts.current[active] = values;
      },
    }),
    [active, seed],
  );
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <Segmented<"a" | "b">
        label="Estimate scenario"
        value={active}
        options={[
          { value: "a", label: "Scenario A" },
          { value: "b", label: "Scenario B" },
        ]}
        onValueChange={(next) => {
          if (next === active || !drafts.current[active]) return;
          setOtherEstimate(estimate.current);
          estimate.current = null;
          setSeed(drafts.current[next] ?? drafts.current[active]);
          setActive(next);
        }}
      />
      <p className="text-footnote text-ink-muted" role="status">
        {active === "a"
          ? "Try a copy in B. Changes stay on this device."
          : "B is a temporary copy. Closing the controls discards B."}
      </p>
      {otherEstimate && (
        <div className="flex flex-wrap items-baseline gap-x-3 rounded-input bg-inset px-4 py-3 text-callout">
          <span className="text-footnote font-medium text-ink-muted">
            Scenario {active === "b" ? "A" : "B"}
          </span>
          <span>{otherEstimate}</span>
        </div>
      )}
      <ScenarioContext.Provider value={context}>
        <ScenarioPanel key={active} {...props} instant={props.instant || !!seed} />
      </ScenarioContext.Provider>
    </div>
  );
}

function ScenarioPanel({
  input,
  message,
  profile,
  verified,
  instant = false,
}: {
  input: LiveInput;
  message: UIMessage;
  profile: Profile;
  verified: boolean;
  /** Keyboard-opened disclosures land without the rise. */
  instant?: boolean;
}) {
  return (
    <motion.div
      initial={instant ? { opacity: 0 } : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4, transition: spring.snappy }}
      transition={instant ? { duration: 0 } : spring.gentle}
      className="flex flex-col"
    >
      {(input.kind === "medical" || input.kind === "medicalYear") && (
        <MedicalLivePanel
          initial={input.value}
          profile={profile}
          turnId={message.id}
          verified={verified}
          annual={input.kind === "medicalYear"}
        />
      )}
      {input.kind === "household" && (
        <HouseholdLivePanel initial={input.value} turnId={message.id} verified={verified} />
      )}
      {input.kind === "insurance" && (
        <InsuranceLivePanel initial={input.value} turnId={message.id} verified={verified} />
      )}
      {input.kind === "credit" && (
        <CreditLivePanel
          initial={input.value}
          profile={profile}
          turnId={message.id}
          verified={verified}
        />
      )}
      {input.kind === "creditCard" && (
        <CreditCardLivePanel initial={input.value} turnId={message.id} verified={verified} />
      )}
      {input.kind === "creditCardLimit" && (
        <CreditCardLimitLivePanel initial={input.value} turnId={message.id} verified={verified} />
      )}
      {input.kind === "homeLoan" && (
        <HomeLoanLivePanel initial={input.value} turnId={message.id} verified={verified} />
      )}
      {input.kind === "simulate" && <SimulateLivePanel initial={input.value} turnId={message.id} />}
    </motion.div>
  );
}

/** Desktop "Adjust details" actions (pinned verdict, Change details) expand the inline panel via this event. */
export const OPEN_WHATIF_EVENT = "truequote:open-whatif";

export function dispatchOpenWhatIf(turnId: string): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<{ turnId: string }>(OPEN_WHATIF_EVENT, { detail: { turnId } }),
  );
}

/**
 * What-if controls. Inline on a desktop behind an "Adjust details"
 * disclosure (the sliders are an advanced tool, not part of the answer, and
 * only the latest turn keeps one on the desk); a tall sheet on a phone,
 * opened from the pinned verdict or the composer.
 */
export function LiveTuner({
  message,
  profile,
  verified = true,
  variant = "inline",
  latest = true,
}: {
  message: UIMessage;
  profile: Profile;
  verified?: boolean;
  variant?: "inline" | "sheet";
  /** Only the newest turn carries an inline panel; older turns' what-ifs are done. */
  latest?: boolean;
}) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [panelInstant, setPanelInstant] = useState(false);
  // The pinned-verdict / Change-details actions land here on desktop: expand
  // the disclosure for this turn so the tap opens the controls, not just
  // scrolls to a collapsed heading.
  useEffect(() => {
    const onOpen = (event: Event) => {
      const turnId = (event as CustomEvent<{ turnId?: string }>).detail?.turnId;
      if (turnId === message.id) setDetailsOpen(true);
    };
    window.addEventListener(OPEN_WHATIF_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_WHATIF_EVENT, onOpen);
  }, [message.id]);
  const input = useMemo(() => readInput(message), [message]);
  // The inline panel is CSS-hidden below md, but mounting it still fired
  // the dynamic imports on phones — the audience least able to pay for
  // them. Gate the mount itself on the breakpoint the CSS uses; phones
  // reach the same panel through the What-if sheet, mounted on open.
  const isDesktop = useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia("(min-width: 768px)");
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia("(min-width: 768px)").matches,
    () => false,
  );
  if (!input) return null;

  if (variant === "sheet") {
    return (
      <WhatIfStickySummaryContext.Provider value={true}>
        <Panel input={input} message={message} profile={profile} verified={verified} />
      </WhatIfStickySummaryContext.Provider>
    );
  }
  if (!isDesktop || !latest) return null;

  const panelId = `what-if-${message.id}-panel`;
  const controlsId = `${panelId}-controls`;

  return (
    <section
      id={panelId}
      aria-label="Adjust details"
      className="hidden w-full scroll-mt-4 flex-col gap-3 md:flex"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-sans text-title-2 font-semibold text-ink">Adjust details</h2>
          <p className="mt-1.5 max-w-[58ch] text-footnote text-ink-muted">
            {tuningControlCount(input)} {tuningControlCount(input) === 1 ? "control" : "controls"}.
            Estimates use the rate tables stored on this device and may differ from your original
            comparison.
          </p>
        </div>
        <motion.button
          type="button"
          onClick={(event) => {
            setPanelInstant(event.detail === 0);
            setDetailsOpen((value) => !value);
          }}
          aria-expanded={detailsOpen}
          aria-controls={controlsId}
          whileTap={press}
          transition={spring.snappy}
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-line-strong bg-shell px-4 text-footnote font-medium text-ink transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:border-accent [@media(hover:hover)_and_(pointer:fine)]:hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <SlidersHorizontal aria-hidden className="size-4" />
          {detailsOpen ? "Hide controls" : "Adjust details"}
          <CaretDown
            aria-hidden
            className={`size-4 transition-transform duration-short ease-ui ${detailsOpen ? "rotate-180" : ""}`}
          />
        </motion.button>
      </div>
      <AnimatePresence initial={false}>
        {detailsOpen && (
          <div id={controlsId} className="scroll-mt-4">
            <Panel
              input={input}
              message={message}
              profile={profile}
              verified={verified}
              instant={panelInstant}
            />
          </div>
        )}
      </AnimatePresence>
    </section>
  );
}

/** The phone version: the same live panel, in a tall sheet. */
export function WhatIfSheet({
  message,
  profile,
  verified,
  open,
  onClose,
}: {
  message: UIMessage | null;
  profile: Profile;
  verified: boolean;
  open: boolean;
  onClose: () => void;
}) {
  const input = message ? readInput(message) : null;
  const controlCount = input ? tuningControlCount(input) : null;
  return (
    <Sheet open={open} onClose={onClose} title="Adjust details" snap="tall">
      <div className="flex flex-col gap-4 pb-2">
        <p className="text-body text-ink-muted">
          {controlCount !== null
            ? `${controlCount} ${controlCount === 1 ? "control" : "controls"}. `
            : ""}
          Estimates use local rate tables and may differ from your original comparison.
        </p>
        {message ? (
          <LiveTuner message={message} profile={profile} verified={verified} variant="sheet" />
        ) : null}
      </div>
    </Sheet>
  );
}
