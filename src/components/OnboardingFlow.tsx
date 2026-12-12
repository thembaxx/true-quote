"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowCounterClockwise,
  ArrowLeft,
  ArrowRight,
  Bank,
  Car,
  Check,
  CreditCard,
  Heartbeat,
  Minus,
  Plus,
  X,
} from "@phosphor-icons/react";
import * as Dialog from "@radix-ui/react-dialog";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { formatZar } from "@/lib/engine/money";
import {
  EASE_EDITORIAL,
  SPRING_TACTILE,
  TAP_SCALE,
  duration,
  spring,
  stepperPress,
} from "@/lib/motion";
import {
  EditorialReveal,
  StaggerCard,
  StaggerDeck,
  StepTransition,
} from "@/components/motion/primitives";
import {
  CATCHES_FOR_CATEGORY,
  CATCH_LABELS,
  DEFAULT_ONBOARDING_CALIBRATION,
  resolveCalibration,
  type CatchId,
  type MedicalPriority,
  type OnboardingCalibration,
  type OnboardingCategory,
  type OnboardingMetricEvent,
} from "@/lib/onboarding";

type Draft = Omit<OnboardingCalibration, "category"> & { category: OnboardingCategory | null };
type Step = 1 | 2 | 3;

const STEPS: readonly Step[] = [1, 2, 3];

const CATEGORY_CARDS: readonly {
  id: OnboardingCategory;
  label: string;
  detail: string;
  Icon: typeof Heartbeat;
}[] = [
  {
    id: "medical",
    label: "Medical aid",
    detail: "Plans & day-to-day cover",
    Icon: Heartbeat,
  },
  {
    id: "car",
    label: "Car and asset cover",
    detail: "By car value, excess led",
    Icon: Car,
  },
  {
    id: "loan",
    label: "Personal loans",
    detail: "Rates, initiation fees led",
    Icon: Bank,
  },
  {
    id: "card",
    label: "Credit cards",
    detail: "Monthly fees, interest led",
    Icon: CreditCard,
  },
];

const PRIORITIES: readonly { id: MedicalPriority; label: string }[] = [
  { id: "lowest-premium", label: "Lowest monthly premium" },
  { id: "zero-copayment", label: "Zero hospital co-payment" },
  { id: "day-to-day", label: "Day-to-day cover" },
];

const CAR_VALUES: readonly number[] = [150_000, 250_000, 400_000];
const LOAN_AMOUNTS: readonly number[] = [20_000, 50_000, 100_000];
const LOAN_TERMS: readonly number[] = [12, 24, 36, 60];
const CARD_LIMITS: readonly number[] = [5_000, 20_000, 50_000];

const FOCUS_RING =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const PRIMARY_BUTTON =
  "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-accent-fill px-6 text-body font-semibold text-on-accent shadow-rest transition-colors duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:bg-accent-deep disabled:cursor-not-allowed disabled:opacity-45";
const GHOST_BUTTON =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-3 text-callout font-medium text-ink-muted transition-colors duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink";

function SelectionMark({ selected }: { selected: boolean }) {
  return (
    <span
      aria-hidden
      className={`ml-auto grid size-6 shrink-0 place-items-center rounded-full transition-colors duration-micro ease-strong-out ${
        selected ? "bg-accent-fill text-on-accent" : "border border-line-strong"
      }`}
    >
      {selected && <Check className="size-3.5" weight="bold" />}
    </span>
  );
}

/** One full-width choice row: leading tile, title and detail, seam mark. */
function ChoiceRow({
  selected,
  onClick,
  title,
  detail,
  leading,
}: {
  selected: boolean;
  onClick: () => void;
  title: string;
  detail?: string;
  leading?: ReactNode;
}) {
  return (
    <motion.button
      type="button"
      aria-pressed={selected}
      data-selected={selected}
      onClick={onClick}
      whileTap={{ scale: TAP_SCALE }}
      transition={SPRING_TACTILE}
      className={`flex w-full items-center gap-3 rounded-3xl border px-3.5 py-3 text-left transition-colors duration-micro ease-strong-out ${FOCUS_RING} ${
        selected
          ? "border-accent bg-accent-soft/50 shadow-rest"
          : "border-line bg-shell/70 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset/70"
      }`}
    >
      {leading}
      <span className="min-w-0">
        <span className="block text-body font-medium text-ink">{title}</span>
        {detail && <span className="mt-0.5 block text-footnote text-ink-muted">{detail}</span>}
      </span>
      <SelectionMark selected={selected} />
    </motion.button>
  );
}

function IconTile({ selected, children }: { selected: boolean; children: ReactNode }) {
  return (
    <span
      aria-hidden
      className={`grid size-11 shrink-0 place-items-center rounded-card-sm transition-colors duration-micro ease-strong-out ${
        selected ? "bg-accent-fill text-on-accent" : "bg-accent-soft/70 text-accent"
      }`}
    >
      {children}
    </span>
  );
}

/** A large amount/term tile in the uniform picker grid. */
function OptionTile({
  selected,
  onClick,
  children,
  className = "",
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.button
      type="button"
      aria-pressed={selected}
      data-selected={selected}
      onClick={onClick}
      whileTap={{ scale: TAP_SCALE }}
      transition={SPRING_TACTILE}
      className={`inline-flex min-h-13 items-center justify-center rounded-[1.25rem] border px-3 text-body font-semibold transition-colors duration-micro ease-strong-out ${FOCUS_RING} ${
        selected
          ? "border-transparent bg-accent-fill text-on-accent shadow-rest"
          : "border-line bg-shell/70 text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset/70"
      } ${className}`}
    >
      {children}
    </motion.button>
  );
}

function ZarInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (next: number) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={`zar-${label}`} className="text-callout font-medium text-ink">
        {label}
      </label>
      <input
        id={`zar-${label}`}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={value === 0 ? "" : String(value)}
        placeholder="Custom amount in rand"
        onChange={(event) => {
          const digits = event.target.value.replace(/[^\d]/g, "");
          onChange(digits === "" ? 0 : Number(digits));
        }}
        className={`min-h-12 w-full rounded-input border border-line bg-shell/80 px-4 text-body text-ink shadow-rest placeholder:text-ink-subtle ${FOCUS_RING}`}
      />
    </div>
  );
}

/** One row of an iOS-style grouped stepper list. */
function StepperRow({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (next: number) => void;
}) {
  const buttonClass =
    "grid size-11 shrink-0 place-items-center rounded-full border border-line bg-shell text-ink shadow-rest transition-colors duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset disabled:cursor-not-allowed disabled:opacity-40";
  return (
    <div className="flex min-h-16 items-center justify-between gap-3 px-4 py-2">
      <span className="text-body font-medium text-ink">{label}</span>
      <span className="flex items-center gap-2">
        <motion.button
          type="button"
          aria-label={`Decrease ${label.toLowerCase()}`}
          disabled={value <= min}
          onClick={() => onChange(Math.max(min, value - 1))}
          whileTap={stepperPress}
          transition={SPRING_TACTILE}
          className={`${buttonClass} ${FOCUS_RING}`}
        >
          <Minus aria-hidden className="size-4.5" weight="bold" />
        </motion.button>
        <span
          aria-live="polite"
          aria-label={`${value} ${label.toLowerCase()}`}
          className="min-w-10 text-center text-title-3 font-semibold tabular-nums text-ink"
        >
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={value}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: duration.short, ease: EASE_EDITORIAL }}
              className="inline-block tabular-nums"
            >
              {value}
            </motion.span>
          </AnimatePresence>
        </span>
        <motion.button
          type="button"
          aria-label={`Increase ${label.toLowerCase()}`}
          disabled={value >= max}
          onClick={() => onChange(Math.min(max, value + 1))}
          whileTap={stepperPress}
          transition={SPRING_TACTILE}
          className={`${buttonClass} ${FOCUS_RING}`}
        >
          <Plus aria-hidden className="size-4.5" weight="bold" />
        </motion.button>
      </span>
    </div>
  );
}

function SectionLabel({ children }: { children: ReactNode }) {
  return <p className="text-body font-semibold text-ink">{children}</p>;
}

/**
 * The opening setup as a popup card over a blurred scrim: pick a
 * comparison, dial in its baseline, then choose which catch leads. Steps
 * move with buttons, the progress segments, or arrow keys, drifting
 * directionally (`StepTransition`); a step cannot be left forwards until
 * its choices are valid.
 * Purely local — the draft lives here until the person finishes, so closing
 * mid-replay discards the edits and keeps the calibration they already had.
 */
export function OnboardingFlow({
  initial,
  onComplete,
  onDismiss,
  onMetric,
}: {
  /** Saved or link-shared calibration to pre-fill, or null for a cold start. */
  initial: OnboardingCalibration | null;
  onComplete: (calibration: OnboardingCalibration) => void;
  onDismiss: (step: Step) => void;
  /** Local funnel counters (step views, shown). No answers ride along. */
  onMetric?: (event: OnboardingMetricEvent) => void;
}) {
  const reduce = useReducedMotion();
  const headingRefs = useRef<Partial<Record<Step, HTMLHeadingElement | null>>>({});
  const celebrationHeadingRef = useRef<HTMLHeadingElement>(null);
  const completedRef = useRef(false);
  const finishTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [celebrating, setCelebrating] = useState(false);
  // Keyboard step changes (arrows) land instantly; pointer ones slide.
  const [keyboardSteps, setKeyboardSteps] = useState(false);
  const [step, setStep] = useState<Step>(1);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [customField, setCustomField] = useState<string | null>(null);
  // Smart default: the entry-chip baseline category is preselected, so the
  // first slide can be passed with one tap and Continue already advances.
  const [draft, setDraft] = useState<Draft>(() =>
    initial ? { ...initial } : { ...DEFAULT_ONBOARDING_CALIBRATION },
  );

  const update = (patch: Partial<Draft>) => setDraft((previous) => ({ ...previous, ...patch }));
  const category = draft.category;

  const amountValid =
    category === "car"
      ? draft.valueZar >= 1_000
      : category === "loan"
        ? draft.amountZar >= 1_000
        : category === "card"
          ? draft.cardIntent === "limit"
            ? draft.limitZar >= 100
            : draft.balanceZar >= 100 && draft.paymentZar >= 100
          : true;

  const canAdvance = step === 1 ? category !== null : amountValid;

  // Forwards progress is gated here: a step cannot be left forwards until
  // its choices are valid. Buttons, segments and arrow keys all transition
  // through `goTo`, which records the direction the slide should drift.
  const stepRef = useRef(step);
  useEffect(() => {
    stepRef.current = step;
  });

  const goTo = (target: Step) => {
    if (target === step) return;
    if (target > step) {
      // Forwards only through valid slides: category first, amounts second.
      if (step === 1 && !category) return;
      if (target === 3 && !amountValid) return;
      if (step === 2 && !amountValid) return;
    }
    setDirection(target > step ? 1 : -1);
    setStep(target);
  };
  const goNext = () => {
    if (step < 3 && canAdvance) goTo((step + 1) as Step);
  };
  const goPrev = () => {
    if (step > 1) goTo((step - 1) as Step);
  };

  // A new slide is a new page in the setup: land focus on its heading once
  // the transition settles, so a keyboard or screen-reader user is not left
  // on a control that went inert. `StepTransition` fires this on entry.
  const focusStepHeading = () => {
    headingRefs.current[stepRef.current]?.focus({ preventScroll: true });
  };

  // Local funnel: one "shown" per mount, one view per slide reached. The
  // refs keep dev StrictMode's double effect from counting twice.
  const shownRecorded = useRef(false);
  const stepsRecorded = useRef<ReadonlySet<Step>>(new Set());
  useEffect(() => {
    if (shownRecorded.current) return;
    shownRecorded.current = true;
    onMetric?.("shown");
  }, [onMetric]);
  useEffect(() => {
    if (stepsRecorded.current.has(step)) return;
    stepsRecorded.current = new Set([...stepsRecorded.current, step]);
    const events: readonly OnboardingMetricEvent[] = ["step1", "step2", "step3"];
    onMetric?.(events[step - 1]);
  }, [step, onMetric]);

  const completeNow = () => {
    if (completedRef.current || !category) return;
    completedRef.current = true;
    if (finishTimer.current) clearTimeout(finishTimer.current);
    onComplete(resolveCalibration({ ...draft, category }));
  };

  // Completion gets a beat of celebration before the comparison lands; the
  // panel itself is one tap to skip ahead. It never gates the payoff long:
  // just over a second, and a quarter of that under reduced motion.
  const finish = () => {
    if (!category || !amountValid || completedRef.current) return;
    setCelebrating(true);
    finishTimer.current = setTimeout(completeNow, reduce ? 250 : 1100);
  };

  useEffect(() => {
    if (celebrating) celebrationHeadingRef.current?.focus({ preventScroll: true });
  }, [celebrating]);

  useEffect(
    () => () => {
      if (finishTimer.current) clearTimeout(finishTimer.current);
    },
    [],
  );

  const dismiss = () => onDismiss(step);

  const stepSubtext = (slide: Step): string =>
    slide === 1
      ? "Pick one to calibrate the rate tables. You can switch or combine anytime."
      : slide === 2
        ? category === "car"
          ? "The value the cover is priced against."
          : category === "loan"
            ? "The amount and term priced side by side."
            : category === "card"
              ? draft.cardIntent === "limit"
                ? "The limit the monthly-fee comparison is priced at."
                : "What you owe, and what you can pay each month."
              : "The household the premiums are priced for."
        : "Optional: we lead every card with the fine print you want to avoid. Pick any that matter most.";

  const slideTitle = (slide: Step): string =>
    slide === 1
      ? "What are you comparing today?"
      : slide === 2
        ? "Dial in the baseline"
        : "Which catch matters most to you?";

  // The pinned one-line summary above the footer CTA: the persistent anchor
  // across steps (Anything's fixed composer, translated). It only ever
  // restates choices already made on screen, so it can never promise a
  // figure the rate tables do not carry.
  const baselineSummary = ((): string => {
    switch (category) {
      case "car":
        return `Car cover · ${formatZar(draft.valueZar)}`;
      case "loan":
        return `Personal loan · ${formatZar(draft.amountZar)} · ${draft.termMonths} months`;
      case "card":
        return draft.cardIntent === "limit"
          ? `Credit card · ${formatZar(draft.limitZar)} limit`
          : `Pay off ${formatZar(draft.balanceZar)} · ${formatZar(draft.paymentZar)}/mo`;
      default: {
        const adults = draft.adults === 1 ? "1 adult" : `${draft.adults} adults`;
        const children =
          draft.children === 0
            ? "no children"
            : draft.children === 1
              ? "1 child"
              : `${draft.children} children`;
        return `Medical aid · ${adults} · ${children}`;
      }
    }
  })();

  // Step 1's catch example, inside the subtext (always above the fold:
  // an under-the-rows preview would sit below it on phone heights).
  const categoryLeadCatch = category ? CATCHES_FOR_CATEGORY[category][0] : null;

  // The completion beat as a short causal cascade (checked → catch led →
  // figures) inside the existing celebration window, instead of an idle
  // check: the wait reads as verification, not decoration. The wording
  // states intent, never a check that has not run yet.
  const leadingCatch = draft.catches[0];
  const celebrationTicks: readonly string[] = category
    ? [
        `${{ medical: "Medical aid", car: "Car cover", loan: "Personal loan", card: "Credit card" }[category]} baseline set`,
        leadingCatch
          ? `Leading with ${CATCH_LABELS[leadingCatch].charAt(0).toLowerCase()}${CATCH_LABELS[leadingCatch].slice(1)}`
          : "Every card leads with its catch",
        "Figures from the rate tables",
      ]
    : [];

  const renderSlide1 = () => (
    <StaggerDeck role="group" aria-label="Comparison" className="mt-5 flex flex-col gap-2.5">
      {CATEGORY_CARDS.map((card) => {
        const selected = category === card.id;
        return (
          <StaggerCard key={card.id}>
            <ChoiceRow
              selected={selected}
              onClick={() => update({ category: card.id })}
              title={card.label}
              detail={card.detail}
              leading={
                <IconTile selected={selected}>
                  <card.Icon
                    aria-hidden
                    className="size-6"
                    weight={selected ? "fill" : "regular"}
                  />
                </IconTile>
              }
            />
          </StaggerCard>
        );
      })}
    </StaggerDeck>
  );

  const renderSlide2 = () => {
    if (category === "car") {
      return (
        <div className="mt-7 flex flex-col gap-4">
          <SectionLabel>Car value</SectionLabel>
          <div role="group" aria-label="Car value" className="grid grid-cols-3 gap-2">
            {CAR_VALUES.map((value) => (
              <OptionTile
                key={value}
                selected={draft.valueZar === value}
                onClick={() => {
                  setCustomField(null);
                  update({ valueZar: value });
                }}
              >
                {formatZar(value)}
              </OptionTile>
            ))}
          </div>
          <OptionTile
            selected={customField === "value" || !CAR_VALUES.includes(draft.valueZar)}
            onClick={() => setCustomField("value")}
            className="w-full"
          >
            Custom ZAR
          </OptionTile>
          <AnimatePresence initial={false}>
            {(customField === "value" || !CAR_VALUES.includes(draft.valueZar)) && (
              <motion.div
                key="custom-car-value"
                initial={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
                animate={reduce ? { opacity: 1 } : { height: "auto", opacity: 1 }}
                exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
                transition={spring.gentle}
                className="overflow-hidden"
              >
                <ZarInput
                  label="Car value in rand"
                  value={draft.valueZar}
                  onChange={(valueZar) => update({ valueZar })}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      );
    }
    if (category === "loan") {
      return (
        <div className="mt-7 flex flex-col gap-6">
          <div className="flex flex-col gap-3">
            <SectionLabel>Loan amount</SectionLabel>
            <div role="group" aria-label="Loan amount" className="grid grid-cols-3 gap-2">
              {LOAN_AMOUNTS.map((amount) => (
                <OptionTile
                  key={amount}
                  selected={draft.amountZar === amount}
                  onClick={() => {
                    setCustomField(null);
                    update({ amountZar: amount });
                  }}
                >
                  {formatZar(amount)}
                </OptionTile>
              ))}
            </div>
            <OptionTile
              selected={customField === "amount" || !LOAN_AMOUNTS.includes(draft.amountZar)}
              onClick={() => setCustomField("amount")}
              className="w-full"
            >
              Custom ZAR
            </OptionTile>
            <AnimatePresence initial={false}>
              {(customField === "amount" || !LOAN_AMOUNTS.includes(draft.amountZar)) && (
                <motion.div
                  key="custom-loan-amount"
                  initial={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
                  animate={reduce ? { opacity: 1 } : { height: "auto", opacity: 1 }}
                  exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
                  transition={spring.gentle}
                  className="overflow-hidden"
                >
                  <ZarInput
                    label="Loan amount in rand"
                    value={draft.amountZar}
                    onChange={(amountZar) => update({ amountZar })}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <div className="flex flex-col gap-3">
            <SectionLabel>Term</SectionLabel>
            <div role="group" aria-label="Loan term" className="grid grid-cols-4 gap-2">
              {LOAN_TERMS.map((term) => (
                <OptionTile
                  key={term}
                  selected={draft.termMonths === term}
                  onClick={() => update({ termMonths: term })}
                  className="text-footnote"
                >
                  {term} mo
                </OptionTile>
              ))}
            </div>
          </div>
        </div>
      );
    }
    if (category === "card") {
      return (
        <motion.div
          layout
          transition={{ layout: { ...spring.gentle } }}
          className="mt-7 flex flex-col gap-6"
        >
          <div className="flex flex-col gap-3">
            <SectionLabel>What are you doing with the card?</SectionLabel>
            <div role="group" aria-label="Credit card intent" className="flex flex-col gap-2.5">
              <ChoiceRow
                selected={draft.cardIntent === "limit"}
                onClick={() => update({ cardIntent: "limit" })}
                title="Open a card at a limit"
                detail="Monthly fees at that limit"
                leading={
                  <IconTile selected={draft.cardIntent === "limit"}>
                    <CreditCard
                      aria-hidden
                      className="size-6"
                      weight={draft.cardIntent === "limit" ? "fill" : "regular"}
                    />
                  </IconTile>
                }
              />
              <ChoiceRow
                selected={draft.cardIntent === "payoff"}
                onClick={() => update({ cardIntent: "payoff" })}
                title="Pay off a balance"
                detail="Months to settle and total cost"
                leading={
                  <IconTile selected={draft.cardIntent === "payoff"}>
                    <ArrowCounterClockwise
                      aria-hidden
                      className="size-6"
                      weight={draft.cardIntent === "payoff" ? "fill" : "regular"}
                    />
                  </IconTile>
                }
              />
            </div>
          </div>
          <AnimatePresence initial={false} mode="popLayout">
            {draft.cardIntent === "limit" ? (
              <motion.div
                key="limit"
                initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
                transition={spring.gentle}
                className="flex flex-col gap-3"
              >
                <SectionLabel>Card limit</SectionLabel>
                <div role="group" aria-label="Card limit" className="grid grid-cols-3 gap-2">
                  {CARD_LIMITS.map((limit) => (
                    <OptionTile
                      key={limit}
                      selected={draft.limitZar === limit}
                      onClick={() => {
                        setCustomField(null);
                        update({ limitZar: limit });
                      }}
                    >
                      {formatZar(limit)}
                    </OptionTile>
                  ))}
                </div>
                <OptionTile
                  selected={customField === "limit" || !CARD_LIMITS.includes(draft.limitZar)}
                  onClick={() => setCustomField("limit")}
                  className="w-full"
                >
                  Custom ZAR
                </OptionTile>
                <AnimatePresence initial={false}>
                  {(customField === "limit" || !CARD_LIMITS.includes(draft.limitZar)) && (
                    <motion.div
                      key="custom-card-limit"
                      initial={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
                      animate={reduce ? { opacity: 1 } : { height: "auto", opacity: 1 }}
                      exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
                      transition={spring.gentle}
                      className="overflow-hidden"
                    >
                      <ZarInput
                        label="Card limit in rand"
                        value={draft.limitZar}
                        onChange={(limitZar) => update({ limitZar })}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            ) : (
              <motion.div
                key="payoff"
                initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
                transition={spring.gentle}
                className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2"
              >
                <ZarInput
                  label="Balance you owe"
                  value={draft.balanceZar}
                  onChange={(balanceZar) => update({ balanceZar })}
                />
                <ZarInput
                  label="You can pay each month"
                  value={draft.paymentZar}
                  onChange={(paymentZar) => update({ paymentZar })}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      );
    }
    // Medical aid is the default slide-2 surface; with no category picked the
    // slide is unreachable forwards, so this also covers the cold-start draft.
    return (
      <div className="mt-7 flex flex-col gap-6">
        <EditorialReveal className="overflow-hidden rounded-3xl border border-line bg-shell/70 shadow-rest">
          <div className="divide-y divide-line">
            <StepperRow
              label="Adults"
              value={draft.adults}
              min={1}
              max={6}
              onChange={(adults) => update({ adults })}
            />
            <StepperRow
              label="Children"
              value={draft.children}
              min={0}
              max={10}
              onChange={(children) => update({ children })}
            />
          </div>
        </EditorialReveal>
        <div className="flex flex-col gap-3">
          <SectionLabel>What matters most</SectionLabel>
          <div role="group" aria-label="Medical priority" className="flex flex-col gap-2.5">
            {PRIORITIES.map((priority) => (
              <ChoiceRow
                key={priority.id}
                selected={draft.priority === priority.id}
                onClick={() => update({ priority: priority.id })}
                title={priority.label}
              />
            ))}
          </div>
        </div>
      </div>
    );
  };

  const renderSlide3 = () => {
    if (!category) return null;
    return (
      <div className="mt-7">
        <div role="group" aria-label="Catches to lead with" className="flex flex-col gap-2.5">
          {CATCHES_FOR_CATEGORY[category].map((catchId: CatchId) => {
            const selected = draft.catches.includes(catchId);
            return (
              <ChoiceRow
                key={catchId}
                selected={selected}
                onClick={() =>
                  update({
                    catches: selected
                      ? draft.catches.filter((picked) => picked !== catchId)
                      : [...draft.catches, catchId],
                  })
                }
                title={CATCH_LABELS[catchId]}
              />
            );
          })}
        </div>
        <p className="mt-4 text-footnote text-ink-muted">
          No picks? Show quotes anyway: every card still leads with its own catch, picked or not.
        </p>
      </div>
    );
  };

  const renderSlide = (slide: Step): ReactNode =>
    slide === 1 ? renderSlide1() : slide === 2 ? renderSlide2() : renderSlide3();

  const segmentDisabled = (target: Step): boolean => {
    if (target <= step) return false;
    if (step === 1 && !category) return true;
    if (target === 3 && !amountValid) return true;
    return step === 2 ? !amountValid : false;
  };

  return (
    <Dialog.Root open onOpenChange={(next) => (!next ? dismiss() : undefined)}>
      <Dialog.Portal>
        <Dialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            headingRefs.current[step]?.focus({ preventScroll: true });
          }}
          onPointerDownCapture={() => setKeyboardSteps(false)}
          onKeyDown={(event) => {
            const target = event.target as HTMLElement;
            if (target.tagName === "INPUT" || target.tagName === "TEXTAREA") return;
            if (target.closest('[role="radio"]')) return;
            if (event.key === "ArrowRight") {
              event.preventDefault();
              setKeyboardSteps(true);
              goNext();
            } else if (event.key === "ArrowLeft") {
              event.preventDefault();
              setKeyboardSteps(true);
              goPrev();
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-scrim/30 p-4 text-ink outline-none backdrop-blur-[6px] backdrop-saturate-150 sm:p-6"
        >
          <Dialog.Title className="sr-only">Getting started setup</Dialog.Title>
          <motion.div
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={spring.gentle}
            data-material="surface"
            className="squircle flex h-full max-h-full w-full max-w-2xl flex-col overflow-hidden rounded-[2rem] border border-line bg-shell/85 shadow-overlay backdrop-blur-md backdrop-saturate-150"
          >
            <header className="shrink-0 px-6 pt-4 sm:px-8">
              <div className="mx-auto flex w-full max-w-xl items-center justify-between gap-3">
                <span className="text-callout font-medium text-ink-muted">Onboarding</span>
                <span className="flex items-center gap-2">
                  <span className="hidden text-callout text-ink-subtle min-[480px]:inline">
                    Step {step} of 3
                  </span>
                  <motion.button
                    type="button"
                    aria-label="Close setup"
                    onClick={dismiss}
                    whileTap={{ scale: TAP_SCALE }}
                    transition={SPRING_TACTILE}
                    className={`grid size-11 shrink-0 place-items-center rounded-full bg-inset text-ink-muted transition-colors duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink ${FOCUS_RING}`}
                  >
                    <X aria-hidden className="size-4.5" weight="bold" />
                  </motion.button>
                </span>
              </div>
              <div
                role="progressbar"
                aria-label="Setup progress"
                aria-valuemin={1}
                aria-valuemax={3}
                aria-valuenow={step}
                className="mx-auto mt-2 flex w-full max-w-xl gap-1.5"
              >
                {STEPS.map((segment) => (
                  <button
                    key={segment}
                    type="button"
                    aria-label={`Go to step ${segment}: ${slideTitle(segment)}`}
                    aria-current={segment === step ? "step" : undefined}
                    disabled={segmentDisabled(segment)}
                    onClick={() => goTo(segment)}
                    // 24px visual bar, 44px hit area: the after pseudo
                    // extends the touch target 10px top and bottom
                    // without growing the header (hit-slop, iOS-style).
                    className={`relative h-6 flex-1 rounded-full bg-transparent outline-none after:absolute after:inset-x-0 after:-inset-y-2.5 after:content-[''] disabled:cursor-default ${FOCUS_RING}`}
                  >
                    <span aria-hidden className="block h-1.5 overflow-hidden rounded-full bg-line">
                      <motion.span
                        data-progress-fill={segment}
                        initial={false}
                        animate={{ scaleX: segment <= step ? 1 : 0 }}
                        transition={
                          reduce
                            ? { duration: 0 }
                            : { duration: duration.medium, ease: EASE_EDITORIAL }
                        }
                        style={{ transformOrigin: "left" }}
                        className="block h-full w-full rounded-full bg-accent-fill"
                      />
                    </span>
                  </button>
                ))}
              </div>
            </header>

            {celebrating ? (
              <div
                className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center"
                onClick={completeNow}
              >
                <motion.span
                  initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.7 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={spring.gentle}
                  className="grid size-20 place-items-center rounded-full bg-accent-fill text-on-accent shadow-lift"
                >
                  <Check aria-hidden className="size-10" weight="bold" />
                </motion.span>
                <h2
                  ref={celebrationHeadingRef}
                  tabIndex={-1}
                  className="mt-7 text-balance text-title-1 font-normal text-ink outline-none"
                >
                  You&rsquo;re set
                </h2>
                <p className="mt-3 max-w-[38ch] text-body text-ink-muted">
                  Running your side-by-side comparison. Catch first, figures from the rate tables.
                </p>
                <ul className="mt-7 flex w-fit max-w-full flex-col items-start gap-2.5 text-left">
                  {celebrationTicks.map((tick, index) => (
                    <motion.li
                      key={tick}
                      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={
                        reduce
                          ? { duration: duration.micro, ease: EASE_EDITORIAL }
                          : { ...SPRING_TACTILE, delay: 0.12 + index * 0.28 }
                      }
                      className="flex items-center gap-2.5 text-callout text-ink-muted"
                    >
                      <span
                        aria-hidden
                        className="grid size-5 shrink-0 place-items-center rounded-full bg-accent-soft text-accent"
                      >
                        <Check aria-hidden className="size-3" weight="bold" />
                      </span>
                      {tick}
                    </motion.li>
                  ))}
                </ul>
                <motion.button
                  type="button"
                  onClick={completeNow}
                  whileTap={{ scale: TAP_SCALE }}
                  transition={SPRING_TACTILE}
                  className={`${PRIMARY_BUTTON} mt-8 max-w-72 ${FOCUS_RING}`}
                >
                  See the comparison
                </motion.button>
              </div>
            ) : (
              <>
                <div
                  role="region"
                  aria-roledescription="carousel"
                  aria-label="Getting started steps"
                  className="flex min-h-0 flex-1 flex-col"
                >
                  <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                    <div className="flex min-h-full flex-col px-6 sm:px-8">
                      <StepTransition
                        step={step}
                        direction={direction}
                        instant={keyboardSteps}
                        onEntered={focusStepHeading}
                        className="mx-auto my-auto w-full max-w-xl py-4"
                      >
                        <h2
                          ref={(el) => {
                            headingRefs.current[step] = el;
                          }}
                          tabIndex={-1}
                          className="text-balance text-title-1 font-normal text-ink outline-none"
                        >
                          {slideTitle(step)}
                        </h2>
                        <p className="mt-2 max-w-[44ch] text-body text-ink-muted">
                          {stepSubtext(step)}
                          {step === 1 && categoryLeadCatch && (
                            <>
                              {" "}
                              <AnimatePresence mode="popLayout" initial={false}>
                                <motion.span
                                  key={categoryLeadCatch}
                                  initial={reduce ? { opacity: 0 } : { opacity: 0, y: 4 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  exit={reduce ? { opacity: 0 } : { opacity: 0, y: -4 }}
                                  transition={{
                                    duration: reduce ? duration.micro : duration.short,
                                    ease: EASE_EDITORIAL,
                                  }}
                                  className="inline-block"
                                >
                                  Catch first, e.g.{" "}
                                  {CATCH_LABELS[categoryLeadCatch].charAt(0).toLowerCase()}
                                  {CATCH_LABELS[categoryLeadCatch].slice(1)}.
                                </motion.span>
                              </AnimatePresence>
                            </>
                          )}
                        </p>
                        {renderSlide(step)}
                      </StepTransition>
                    </div>
                  </div>
                </div>

                <footer className="shrink-0 border-t border-line/70 bg-shell/55 px-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 sm:px-8">
                  <div className="mx-auto flex w-full max-w-xl flex-col gap-1">
                    <div
                      aria-hidden
                      className="flex h-5 items-center justify-center overflow-hidden px-2"
                    >
                      <AnimatePresence mode="popLayout" initial={false}>
                        <motion.span
                          key={baselineSummary}
                          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={reduce ? { opacity: 0 } : { opacity: 0, y: -4 }}
                          transition={{
                            duration: reduce ? duration.micro : duration.short,
                            ease: EASE_EDITORIAL,
                          }}
                          className="block max-w-full truncate text-center text-footnote text-ink-muted"
                        >
                          {baselineSummary}
                        </motion.span>
                      </AnimatePresence>
                    </div>
                    {step < 3 ? (
                      <motion.button
                        type="button"
                        disabled={!canAdvance}
                        onClick={goNext}
                        whileTap={{ scale: TAP_SCALE }}
                        transition={SPRING_TACTILE}
                        className={`${PRIMARY_BUTTON} ${FOCUS_RING}`}
                      >
                        Continue
                        <ArrowRight aria-hidden className="size-5" weight="bold" />
                      </motion.button>
                    ) : (
                      <motion.button
                        type="button"
                        disabled={!category || !amountValid}
                        onClick={finish}
                        whileTap={{ scale: TAP_SCALE }}
                        transition={SPRING_TACTILE}
                        className={`${PRIMARY_BUTTON} ${FOCUS_RING}`}
                      >
                        Show side-by-side quotes
                      </motion.button>
                    )}
                    <div className="flex items-center gap-2">
                      {step > 1 ? (
                        <motion.button
                          type="button"
                          onClick={goPrev}
                          whileTap={{ scale: TAP_SCALE }}
                          transition={SPRING_TACTILE}
                          className={`${GHOST_BUTTON} ${FOCUS_RING}`}
                        >
                          <ArrowLeft aria-hidden className="size-4" weight="bold" />
                          Back
                        </motion.button>
                      ) : null}
                      <span className="flex-1" />
                      <motion.button
                        type="button"
                        onClick={dismiss}
                        whileTap={{ scale: TAP_SCALE }}
                        transition={SPRING_TACTILE}
                        className={`inline-flex min-h-11 items-center px-2 text-caption font-medium text-ink-muted underline-offset-4 transition-colors duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:underline ${FOCUS_RING}`}
                      >
                        Skip to free-text prompt
                        <ArrowRight aria-hidden className="ml-1 size-3.5" weight="bold" />
                      </motion.button>
                    </div>
                  </div>
                </footer>
              </>
            )}
          </motion.div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
