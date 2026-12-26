"use client";

import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Check, Copy, WarningCircle } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { BET_WHATSAPP } from "@/lib/bets";
import { triggerHaptic } from "@/lib/haptics";
import { duration, ease } from "@/lib/motion";
import { Disclosure } from "@/components/ui/Accordion";
import { CatchText } from "@/components/ui/CatchText";
import { EditorialSpot } from "@/components/ui/EditorialSpot";
import { Button } from "@/components/ui/Button";
import { Figure } from "@/components/ui/Figure";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import { formatZar, toZar } from "@/lib/engine/money";
import { formatRateDate } from "@/lib/rate-facts";
import {
  parseRenewalLetter,
  parseRandInput,
  readRenewalText,
  type RenewalLetterParse,
} from "@/lib/renewal-import";
import {
  buildRenewalWhatsAppUrl,
  LATE_JOINER_CAVEAT,
  parseRenewalSource,
  renewalCheck,
  renewalHouseholdLabel,
  renewalPackText,
  renewalQuestionsChecklist,
  renewalShareText,
  RENEWAL_MAX_ADULTS,
  RENEWAL_MAX_CHILDREN,
  RENEWAL_MAX_CHILD_AGE,
  RENEWAL_MAX_COVER_YEARS,
  RENEWAL_MIN_AGE,
  RENEWAL_MAX_AGE,
  type RenewalOutcome,
} from "@/lib/renewal-check";

const NOT_IN_TABLES = "__not-in-tables";
const noopSubscribe = () => () => {};
const getIncomingFrom = () => {
  try {
    return new URLSearchParams(window.location.search).get("from");
  } catch {
    return null;
  }
};
const getIncomingPlan = () => {
  try {
    const candidate = new URLSearchParams(window.location.search).get("plan");
    return candidate && MEDICAL_PLANS.some((plan) => plan.id === candidate) ? candidate : null;
  } catch {
    return null;
  }
};
const getServerIncomingFrom = () => null;
const getCanNativeShare = () =>
  typeof navigator !== "undefined" && typeof navigator.share === "function";
const getServerCanNativeShare = () => false;
const fieldLabel = "block text-callout font-semibold text-ink";
const panel = "rounded-card border border-line bg-shell px-4 py-4 sm:px-5";
const smallAction =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-line bg-surface px-4 text-footnote font-semibold text-ink transition-[transform,background-color,border-color] duration-micro ease-ui active:scale-[0.97] active:bg-inset [@media(hover:hover)_and_(pointer:fine)]:hover:border-line-strong [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

function householdCatch(text: string, children: number): { visible: string; hidden: boolean } {
  if (children > 0) return { visible: text, hidden: false };
  const sentences = text.split(/(?<=\.)\s+(?=[A-Z])/);
  const kept = sentences.filter((sentence) => !/\b(?:child|children|dependant)/i.test(sentence));
  if (kept.length === 0 || kept.length === sentences.length) {
    return { visible: text, hidden: false };
  }
  return { visible: kept.join(" "), hidden: true };
}

function HouseholdCatch({ text, dependants }: { text: string; dependants: number }) {
  const c = householdCatch(text, dependants);
  return (
    <div>
      <p className="mt-1.5 flex items-start gap-1.5 text-pretty text-callout text-ink">
        <WarningCircle aria-hidden className="mt-0.5 size-3.5 shrink-0 text-catch" weight="fill" />
        <span>
          <span className="font-semibold text-catch">The catch: </span>
          <CatchText text={c.visible} />
        </span>
      </p>
      {c.hidden && (
        <Disclosure
          label="All conditions"
          triggerClassName="text-footnote text-ink-muted"
          contentClassName="pb-1"
        >
          <p className="text-pretty text-callout text-ink">
            <CatchText text={text} />
          </p>
        </Disclosure>
      )}
    </div>
  );
}

function changeWords(monthlyZar: number, annualZar: number): string {
  if (monthlyZar === 0) return "No change against what you pay now.";
  const up = monthlyZar > 0;
  const month = formatZar(Math.abs(monthlyZar));
  const year = formatZar(Math.abs(annualZar));
  return `${up ? "Up" : "Down"} ${month} a month, ${up ? "up" : "down"} ${year} a year.`;
}

function alternativeDelta(cents: number): string {
  if (cents === 0) return "the same as what you pay now";
  return `${cents > 0 ? "up" : "down"} ${formatZar(toZar(Math.abs(cents)))} a month against what you pay now`;
}

function letterSummary(parsed: RenewalLetterParse): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [];
  if (parsed.planLabel) {
    rows.push({ label: "Plan", value: parsed.planLabel });
  } else if (parsed.schemeOnly && parsed.candidates.length > 0) {
    rows.push({
      label: "Plan",
      value: `Only the scheme matched (${parsed.candidates.map((c) => c.label).join(" or ")}). Choose your option from the list.`,
    });
  } else {
    rows.push({
      label: "Plan",
      value: "No table row matched confidently. Choose your plan from the list.",
    });
  }
  if (parsed.monthlyZar !== null) {
    rows.push({ label: "Monthly amount", value: `${formatZar(parsed.monthlyZar)} a month` });
  } else if (parsed.amountOptions.length > 1) {
    rows.push({
      label: "Monthly amount",
      value: `More than one amount was found (${parsed.amountOptions
        .map((amount) => formatZar(amount))
        .join(", ")}). Type the total monthly contribution yourself.`,
    });
  } else {
    rows.push({
      label: "Monthly amount",
      value: "No monthly amount was found. Type the amount you pay now.",
    });
  }
  return rows;
}

export function RenewalCheck() {
  const headingId = useId();
  const reduce = useAppReducedMotion();
  const resultRef = useRef<HTMLElement | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);
  const [planChoice, setPlanChoice] = useState("");
  const [adults, setAdults] = useState("1");
  const [children, setChildren] = useState("0");
  const [childAgeInputs, setChildAgeInputs] = useState<string[]>([]);
  const [ageYears, setAgeYears] = useState("");
  const [coverYears, setCoverYears] = useState("");
  const [premium, setPremium] = useState("");
  const [result, setResult] = useState<RenewalOutcome | null>(null);
  const [origin, setOrigin] = useState("");
  const incomingFrom = useSyncExternalStore(noopSubscribe, getIncomingFrom, getServerIncomingFrom);
  const incomingPlan = useSyncExternalStore(noopSubscribe, getIncomingPlan, getServerIncomingFrom);
  const incomingSource = useMemo(() => parseRenewalSource(incomingFrom), [incomingFrom]);
  const [userEditedPlan, setUserEditedPlan] = useState(false);
  const resolvedPlanChoice = userEditedPlan ? planChoice : planChoice || incomingPlan || "";
  const [notice, setNotice] = useState("");
  const [copied, setCopied] = useState<"pack" | "questions" | "">("");
  const [showPreview, setShowPreview] = useState(false);
  const [printing, setPrinting] = useState(false);
  const canNativeShare = useSyncExternalStore(
    noopSubscribe,
    getCanNativeShare,
    getServerCanNativeShare,
  );
  const [letterText, setLetterText] = useState("");
  const [letterNote, setLetterNote] = useState("");
  const [letterReading, setLetterReading] = useState(false);
  const [pendingImport, setPendingImport] = useState<{
    parsed: RenewalLetterParse;
    source: "paste" | "file";
  } | null>(null);

  useEffect(() => {
    const beforePrint = () => setPrinting(true);
    const afterPrint = () => setPrinting(false);
    window.addEventListener("beforeprint", beforePrint);
    window.addEventListener("afterprint", afterPrint);
    return () => {
      window.removeEventListener("beforeprint", beforePrint);
      window.removeEventListener("afterprint", afterPrint);
    };
  }, []);

  function edited() {
    setResult(null);
    setNotice("");
    setCopied("");
    setShowPreview(false);
  }

  function check() {
    setNotice("");
    setCopied("");
    if (!resolvedPlanChoice) {
      setResult({
        status: "invalid",
        message: "Choose your current plan from the list, or say it is not in these tables.",
      });
      return;
    }
    const amount = parseRandInput(premium);
    if (amount === null) {
      setResult({
        status: "invalid",
        message: "Enter the monthly amount you pay now in rand, for example 5200.",
      });
      return;
    }
    const childCount = Number(children);
    const trimmedAges = childAgeInputs.slice(0, childCount).map((value) => value.trim());
    let parsedAges: number[] | undefined;
    if (trimmedAges.some((value) => value !== "")) {
      if (!trimmedAges.every((value) => /^\d+$/.test(value))) {
        setResult({
          status: "invalid",
          message: "Enter each child's age as a whole number, or leave every child age blank.",
        });
        return;
      }
      parsedAges = trimmedAges.map(Number);
    }
    const ageText = ageYears.trim();
    const coverText = coverYears.trim();
    let parsedAge: number | undefined;
    let parsedCover: number | undefined;
    if (ageText !== "" || coverText !== "") {
      if (!/^\d+$/.test(ageText) || !/^\d+$/.test(coverText)) {
        setResult({
          status: "invalid",
          message:
            "Enter both the main member's age and years of prior scheme cover as whole numbers, or leave both blank.",
        });
        return;
      }
      parsedAge = Number(ageText);
      parsedCover = Number(coverText);
    }
    const outcome = renewalCheck({
      planId: resolvedPlanChoice === NOT_IN_TABLES ? null : resolvedPlanChoice,
      currentMonthlyZar: amount,
      adults: Number(adults),
      children: childCount,
      ...(parsedAges !== undefined ? { childAges: parsedAges } : {}),
      ...(parsedAge !== undefined && parsedCover !== undefined
        ? { ageYears: parsedAge, creditableCoverYears: parsedCover }
        : {}),
    });
    setOrigin(typeof window === "undefined" ? "" : window.location.origin);
    setResult(outcome);
    window.requestAnimationFrame(() => {
      resultRef.current?.focus({ preventScroll: true });
      if (outcome.status === "priced" || outcome.status === "not-in-tables") {
        triggerHaptic("confirm");
        resultRef.current?.scrollIntoView?.(
          reduce ? { behavior: "auto", block: "start" } : { behavior: "smooth", block: "start" },
        );
      }
    });
  }

  function previewLetter(parsed: RenewalLetterParse, source: "paste" | "file") {
    if (!parsed.planId && !parsed.planLabel && parsed.monthlyZar === null) {
      setPendingImport(null);
      setLetterNote(
        "No table plan or monthly amount was found. Enter the details below, or paste more of the letter.",
      );
      return;
    }
    setPendingImport({ parsed, source });
    setLetterNote("Check the match against your letter before using it.");
  }

  function readPastedLetter() {
    const text = letterText.trim();
    if (!text) {
      setPendingImport(null);
      setLetterNote("Paste the text from your renewal letter or card first.");
      return;
    }
    previewLetter(parseRenewalLetter(text), "paste");
  }

  async function readLetterFile(file: File) {
    setLetterReading(true);
    setPendingImport(null);
    setLetterNote("Reading on this device...");
    try {
      const text = await readRenewalText(file, (message) => setLetterNote(message));
      setLetterText(text.slice(0, 20_000));
      previewLetter(parseRenewalLetter(text), "file");
    } catch {
      setLetterNote(
        "Could not read that file. Try a clearer photo, or paste the text from your letter instead.",
      );
    } finally {
      setLetterReading(false);
    }
  }

  function applyImport() {
    if (!pendingImport) return;
    edited();
    if (pendingImport.parsed.planId) {
      setUserEditedPlan(true);
      setPlanChoice(pendingImport.parsed.planId);
    }
    if (pendingImport.parsed.monthlyZar !== null) {
      setPremium(String(pendingImport.parsed.monthlyZar));
    }
    setPendingImport(null);
    triggerHaptic("tick");
    setLetterNote("Details applied from your letter. Check them, then press Check my renewal.");
  }

  async function copyShareText(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied("pack");
      triggerHaptic("tick");
      setNotice("Copied. Paste it into a message.");
    } catch {
      setNotice("Copying failed. Select the text from the box below instead.");
    }
  }

  async function sharePackText(text: string) {
    try {
      await navigator.share({ title: "QuoteDesk renewal check", text });
      setCopied("");
      setNotice("Shared.");
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        setNotice("Sharing cancelled.");
        return;
      }
      await copyShareText(text);
    }
  }

  async function copyQuestions(questions: readonly string[]) {
    const checklist = renewalQuestionsChecklist(questions);
    if (!checklist) return;
    try {
      await navigator.clipboard.writeText(checklist);
      setCopied("questions");
      triggerHaptic("tick");
      setNotice("Copied questions checklist. Paste it into a message or call script.");
    } catch {
      setNotice("Copying failed. Select the questions above and copy them instead.");
    }
  }

  const shareText = result ? renewalShareText(result) : "";
  const shareable = result?.status === "priced" || result?.status === "not-in-tables";
  const packText = shareText && origin ? renewalPackText(shareText, origin, "pack") : shareText;
  const childCount = Math.min(Number(children) || 0, RENEWAL_MAX_CHILDREN);
  const selectedPlan =
    resolvedPlanChoice && resolvedPlanChoice !== NOT_IN_TABLES
      ? MEDICAL_PLANS.find((plan) => plan.id === resolvedPlanChoice)
      : undefined;
  const adjustPremium = (delta: number) => {
    const current = parseRandInput(premium);
    if (current === null) return;
    const next = Math.max(0, Math.round((current + delta) * 100) / 100);
    edited();
    setPremium(String(next));
    triggerHaptic("tick");
  };
  const priced = result?.status === "priced" ? result : null;
  const breakdown = priced ? priced.breakdown : null;
  const shareResult = result && shareable ? result : null;
  const planCatch = priced ? householdCatch(priced.plan.finePrintCatch, priced.children) : null;
  const resultReady = Boolean(result && result.status !== "invalid" && result.status !== "stale");
  const summaryPlan =
    resolvedPlanChoice === NOT_IN_TABLES
      ? "Your plan, not in these tables"
      : selectedPlan
        ? `${selectedPlan.scheme} ${selectedPlan.plan}`
        : "Your plan";
  const editForm = () => {
    setResult(null);
    setNotice("");
    setCopied("");
    setShowPreview(false);
    window.requestAnimationFrame(() => {
      formRef.current?.querySelector<HTMLElement>("select, input, button")?.focus();
    });
  };

  return (
    <div className="renewal-check" data-renewal-source={incomingSource ?? undefined}>
      <div data-print-hide className="flex flex-col gap-6">
        {resultReady && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
            <p className="min-w-0 text-pretty text-body text-ink">
              {summaryPlan}, {renewalHouseholdLabel(Number(adults), childCount)}, paying{" "}
              {formatZar(parseRandInput(premium) ?? 0)} a month.
            </p>
            <button
              type="button"
              onClick={editForm}
              className="inline-flex min-h-11 items-center rounded-full px-3 text-body font-semibold text-accent underline-offset-4 [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Edit
            </button>
          </div>
        )}
        <div className={resultReady ? "hidden" : panel + " py-2"}>
          <Disclosure
            label="Start from your renewal letter or card"
            triggerClassName="text-callout font-semibold text-ink"
            contentClassName="flex flex-col gap-3 pt-1 pb-2"
          >
            <p className="text-footnote text-ink-muted">
              Paste the text or choose a photo, PDF, TXT or CSV. Everything is read on this device
              and nothing is applied until you confirm it below.
            </p>
            <div className="flex flex-col gap-1.5">
              <label className={fieldLabel} htmlFor={headingId + "-letter"}>
                Renewal letter or card text
              </label>
              <Textarea
                id={headingId + "-letter"}
                rows={3}
                value={letterText}
                onChange={(event) => {
                  setLetterText(event.target.value);
                  setLetterNote("");
                  setPendingImport(null);
                }}
                placeholder="Paste the scheme, plan name and monthly contribution from your letter"
              />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button type="button" variant="secondary" size="sm" onClick={readPastedLetter}>
                Match pasted text
              </Button>
              <label className={fieldLabel + " min-h-11 items-center"}>
                <span className="sr-only">Renewal letter or card file</span>
                <input
                  type="file"
                  aria-label="Renewal letter or card file"
                  className="block min-h-11 w-full max-w-full text-footnote file:mr-3 file:min-h-11 file:rounded-control file:border file:border-line file:bg-surface file:px-3 file:text-footnote file:font-semibold file:text-ink"
                  accept=".pdf,.txt,.csv,.png,.jpg,.jpeg,.webp,.bmp,image/*"
                  disabled={letterReading}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file) void readLetterFile(file);
                  }}
                />
              </label>
            </div>
            {letterReading && (
              <p aria-live="polite" className="text-footnote text-ink-muted">
                Reading on this device...
              </p>
            )}
            {letterNote && (
              <p aria-live="polite" className="text-footnote text-ink-muted">
                {letterNote}
              </p>
            )}
            {pendingImport && (
              <motion.div
                role="region"
                aria-label="Confirm letter details"
                initial={reduce ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: reduce ? 0 : duration.short, ease: ease.out }}
                className="flex flex-col gap-2 rounded-row border border-line-strong bg-inset px-3.5 py-3.5"
              >
                <p className="text-callout font-semibold text-ink">
                  Check these details against your letter
                </p>
                <dl className="flex flex-col gap-1 text-callout">
                  {letterSummary(pendingImport.parsed).map((row) => (
                    <div key={row.label} className="flex flex-col gap-0.5">
                      <dt className="text-ink-muted">{row.label}</dt>
                      <dd className="text-ink">{row.value}</dd>
                    </div>
                  ))}
                </dl>
                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    type="button"
                    size="sm"
                    disabled={
                      !pendingImport.parsed.planId && pendingImport.parsed.monthlyZar === null
                    }
                    onClick={applyImport}
                  >
                    Use these details
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setPendingImport(null);
                      setLetterNote("Letter match dismissed. Nothing was filled.");
                    }}
                  >
                    Dismiss
                  </Button>
                </div>
              </motion.div>
            )}
          </Disclosure>
        </div>

        <form
          ref={formRef}
          className={resultReady ? "hidden" : "flex flex-col gap-4"}
          onSubmit={(event) => {
            event.preventDefault();
            check();
          }}
        >
          <div className="flex flex-col gap-1.5">
            <span className={fieldLabel}>Your current medical plan</span>
            <Select
              label="Your current medical plan"
              value={resolvedPlanChoice || undefined}
              onChange={(value) => {
                edited();
                setUserEditedPlan(true);
                setPlanChoice(value);
              }}
              options={[
                ...MEDICAL_PLANS.map((plan) => ({
                  value: plan.id,
                  label: `${plan.scheme} ${plan.plan}`,
                })),
                { value: NOT_IN_TABLES, label: "My plan is not in these tables" },
              ]}
              placeholder="Choose your plan"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <span className={fieldLabel}>Adults on the policy</span>
              <Select
                label="Adults on the policy"
                value={adults}
                onChange={(value) => {
                  edited();
                  setAdults(value);
                }}
                options={Array.from({ length: RENEWAL_MAX_ADULTS }, (_, index) => index + 1).map(
                  (count) => ({
                    value: String(count),
                    label: count === 1 ? "1 adult (just me)" : `${count} adults`,
                  }),
                )}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <span className={fieldLabel}>Child dependants</span>
              <Select
                label="Child dependants"
                value={children}
                onChange={(value) => {
                  edited();
                  setChildren(value);
                }}
                options={Array.from({ length: RENEWAL_MAX_CHILDREN + 1 }, (_, index) => index).map(
                  (count) => ({
                    value: String(count),
                    label:
                      count === 0 ? "No children" : count === 1 ? "1 child" : `${count} children`,
                  }),
                )}
              />
            </div>
          </div>

          {childCount > 0 && (
            <div className="flex flex-col gap-2">
              <div className="grid gap-3 sm:grid-cols-2">
                {Array.from({ length: childCount }, (_, index) => (
                  <div key={index} className="flex flex-col gap-1.5">
                    <label className={fieldLabel} htmlFor={headingId + `-child-age-${index}`}>
                      Child {index + 1} age
                    </label>
                    <Input
                      id={headingId + `-child-age-${index}`}
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder={`0 to ${RENEWAL_MAX_CHILD_AGE}`}
                      value={childAgeInputs[index] ?? ""}
                      onChange={(event) => {
                        edited();
                        setChildAgeInputs((current) => {
                          const next = [...current];
                          next[index] = event.target.value;
                          return next;
                        });
                      }}
                    />
                  </div>
                ))}
              </div>
              <p className="text-footnote text-ink-muted">
                {selectedPlan?.childRateBelowAge !== undefined
                  ? `${selectedPlan.scheme} ${selectedPlan.plan} charges the child rate below age ${selectedPlan.childRateBelowAge}; at or over it the adult rate applies. `
                  : "A child at or over the scheme's child age pays the adult rate. "}
                Leave every age blank and the desk prices every child at the child rate, and says so
                in the result.
              </p>
            </div>
          )}

          <Disclosure
            label="Add late-joiner details"
            className="border-t border-line"
            triggerClassName="py-3 text-body font-semibold text-ink"
            contentClassName="pb-2"
          >
            <fieldset className="flex flex-col gap-2">
              <legend className="sr-only">Late-joiner penalty (optional)</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <label className={fieldLabel} htmlFor={headingId + "-age-years"}>
                    Main member age
                  </label>
                  <Input
                    id={headingId + "-age-years"}
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder={`${RENEWAL_MIN_AGE} to ${RENEWAL_MAX_AGE}`}
                    value={ageYears}
                    onChange={(event) => {
                      edited();
                      setAgeYears(event.target.value);
                    }}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className={fieldLabel} htmlFor={headingId + "-cover-years"}>
                    Years of prior scheme cover
                  </label>
                  <Input
                    id={headingId + "-cover-years"}
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder={`0 to ${RENEWAL_MAX_COVER_YEARS}`}
                    value={coverYears}
                    onChange={(event) => {
                      edited();
                      setCoverYears(event.target.value);
                    }}
                  />
                </div>
              </div>
              <p className="text-footnote text-ink-muted">
                Only used for the late-joiner penalty. Leave both blank to leave the penalty out;
                the result states that caveat.
              </p>
            </fieldset>
          </Disclosure>

          <div className="flex flex-col gap-1.5">
            <label className={fieldLabel} htmlFor={headingId + "-premium"}>
              What you pay now a month (R)
            </label>
            <Input
              id={headingId + "-premium"}
              type="text"
              inputMode="decimal"
              enterKeyHint="done"
              autoComplete="off"
              placeholder="For example 5200 or R5 200"
              value={premium}
              onChange={(event) => {
                edited();
                setPremium(event.target.value);
              }}
            />
            {parseRandInput(premium) !== null && (
              <div
                className="flex flex-wrap items-center gap-2 pt-1"
                role="group"
                aria-label="Adjust monthly amount"
              >
                <button
                  type="button"
                  onClick={() => adjustPremium(-500)}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full bg-inset px-3.5 text-caption font-semibold tabular-nums text-ink transition-[transform,background-color] duration-micro ease-ui active:scale-[0.97] active:bg-line/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  -R500
                </button>
                <button
                  type="button"
                  onClick={() => adjustPremium(-100)}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full bg-inset px-3.5 text-caption font-semibold tabular-nums text-ink transition-[transform,background-color] duration-micro ease-ui active:scale-[0.97] active:bg-line/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  -R100
                </button>
                <button
                  type="button"
                  onClick={() => adjustPremium(100)}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full bg-inset px-3.5 text-caption font-semibold tabular-nums text-ink transition-[transform,background-color] duration-micro ease-ui active:scale-[0.97] active:bg-line/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  +R100
                </button>
                <button
                  type="button"
                  onClick={() => adjustPremium(500)}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full bg-inset px-3.5 text-caption font-semibold tabular-nums text-ink transition-[transform,background-color] duration-micro ease-ui active:scale-[0.97] active:bg-line/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  +R500
                </button>
              </div>
            )}
            <p className="text-footnote text-ink-muted">
              Use the figure on your renewal letter or latest statement. Type it with or without a
              comma: 5200, R5 200 and R5,200 all work. Nothing is uploaded or saved.
            </p>
          </div>

          <div
            className={
              !shareable
                ? "sticky bottom-0 z-20 -mx-5 border-t border-line/50 bg-page/80 px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5 backdrop-blur-xl saturate-150 sm:static sm:mx-0 sm:border-t-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none"
                : ""
            }
          >
            <Button type="submit" size="md" className="w-full rounded-full sm:w-auto">
              Check my renewal
            </Button>
          </div>
        </form>

        <section
          ref={resultRef}
          tabIndex={-1}
          aria-live="polite"
          aria-labelledby={headingId + "-result"}
          className="flex scroll-mt-20 flex-col gap-5 outline-none"
        >
          {result?.status === "invalid" && (
            <p className={panel} role="alert">
              {result.message}
            </p>
          )}
          {result?.status === "stale" && (
            <p className={panel} role="alert">
              {result.message}
            </p>
          )}

          {priced && breakdown && (
            <motion.div
              key={`${priced.plan.id}-${priced.nextMonthlyZar}-${priced.currentMonthlyZar}`}
              initial={reduce ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reduce ? 0 : duration.short, ease: ease.out }}
              className="flex flex-col gap-5"
            >
              <div className="flex flex-col gap-2">
                <h2
                  id={headingId + "-result"}
                  className="text-balance text-title-2 font-semibold text-ink"
                >
                  {priced.plan.scheme} {priced.plan.plan} in 2027
                </h2>
                <div>
                  <p className="flex items-center gap-1.5 text-subhead font-semibold text-catch">
                    <WarningCircle aria-hidden className="size-3.5 shrink-0" weight="fill" />
                    The catch
                  </p>
                  <p className="mt-1.5 text-pretty text-body text-ink">
                    <CatchText text={planCatch?.visible ?? priced.plan.finePrintCatch} />
                  </p>
                  {planCatch?.hidden && (
                    <Disclosure
                      label="All conditions"
                      triggerClassName="text-subhead text-ink-muted"
                      contentClassName="pb-1"
                    >
                      <p className="text-pretty text-body text-ink">
                        <CatchText text={priced.plan.finePrintCatch} />
                      </p>
                    </Disclosure>
                  )}
                </div>
              </div>

              <dl className="flex flex-col gap-3 text-body">
                <div className="flex flex-col gap-0.5">
                  <dt className="text-callout text-ink-muted">
                    2027 monthly contribution for{" "}
                    {renewalHouseholdLabel(priced.adults, priced.children)}
                  </dt>
                  <dd className="flex flex-wrap items-baseline gap-x-2">
                    <Figure
                      value={formatZar(priced.nextMonthlyZar)}
                      size="figure"
                      announce={false}
                    />
                    <span className="text-footnote text-ink-muted">a month in 2027</span>
                  </dd>
                  <dd className="text-callout text-ink-muted">
                    {formatZar(priced.nextAnnualZar)} over twelve months at this table
                  </dd>
                </div>
                <div className="flex flex-col gap-0.5">
                  <dt className="text-callout text-ink-muted">Against what you pay now</dt>
                  <dd className="text-body text-ink">
                    You said {formatZar(priced.currentMonthlyZar)} a month.{" "}
                    {changeWords(priced.changeMonthlyZar, priced.changeAnnualZar)}
                  </dd>
                </div>
              </dl>

              <div className={panel + " flex flex-col gap-2"}>
                <h3 className="text-callout font-semibold text-ink">How this premium is built</h3>
                <dl className="flex flex-col gap-2 text-callout tabular-nums">
                  <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5">
                    <dt className="text-ink-muted">Principal member</dt>
                    <dd className="text-ink">{formatZar(toZar(breakdown.principalCents))}</dd>
                  </div>
                  <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5">
                    <dt className="text-ink-muted">
                      Adult dependants
                      {breakdown.adultDependants + breakdown.adultRatedChildren > 0
                        ? ` (${breakdown.adultDependants + breakdown.adultRatedChildren} at ${formatZar(toZar(breakdown.adultRateCents))})`
                        : ""}
                    </dt>
                    <dd className="text-ink">{formatZar(toZar(breakdown.adultCents))}</dd>
                  </div>
                  {priced.children > 0 && (
                    <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5">
                      <dt className="text-ink-muted">
                        Child dependants
                        {breakdown.childDependants > 0
                          ? ` (${breakdown.chargedChildren} charged at ${formatZar(toZar(breakdown.childRateCents))}${
                              breakdown.freeChildren > 0
                                ? `, ${breakdown.freeChildren} covered free`
                                : ""
                            })`
                          : ""}
                      </dt>
                      <dd className="text-ink">{formatZar(toZar(breakdown.childCents))}</dd>
                    </div>
                  )}
                  {breakdown.lateJoinerCents !== null && (
                    <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5">
                      <dt className="text-ink-muted">
                        Late-joiner penalty
                        {breakdown.lateJoinerPct !== null ? ` (${breakdown.lateJoinerPct}%)` : ""}
                      </dt>
                      <dd className="text-ink">{formatZar(toZar(breakdown.lateJoinerCents))}</dd>
                    </div>
                  )}
                  <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5 border-t border-line pt-2">
                    <dt className="font-semibold text-ink">Total a month</dt>
                    <dd className="font-semibold text-ink">{formatZar(priced.nextMonthlyZar)}</dd>
                  </div>
                </dl>
                {breakdown.adultRatedChildren > 0 && breakdown.childRateBelowAge !== undefined && (
                  <p className="text-footnote text-ink-muted">
                    {breakdown.adultRatedChildren}{" "}
                    {breakdown.adultRatedChildren === 1 ? "child is" : "children are"} at or over
                    age {breakdown.childRateBelowAge}, so{" "}
                    {breakdown.adultRatedChildren === 1 ? "that child is" : "those children are"}{" "}
                    charged the adult rate.
                  </p>
                )}
                {breakdown.freeChildren > 0 && (
                  <p className="text-footnote text-ink-muted">
                    This scheme charges for up to {breakdown.maxChargedChildren} children; the other{" "}
                    {breakdown.freeChildren} {breakdown.freeChildren === 1 ? "is" : "are"} covered
                    free.
                  </p>
                )}
                {priced.children > 0 &&
                  priced.childAges === undefined &&
                  breakdown.childRateBelowAge !== undefined && (
                    <p className="text-footnote text-ink-muted">
                      Child ages were not given, so every child is priced at the child rate. A child
                      aged {breakdown.childRateBelowAge} or older pays the adult rate.
                    </p>
                  )}
                <p className="text-footnote text-ink-muted">
                  {breakdown.lateJoinerPct !== null && breakdown.lateJoinerCents !== null ? (
                    <>
                      Late-joiner penalty: {breakdown.lateJoinerPct}% of the principal,{" "}
                      {formatZar(toZar(breakdown.lateJoinerCents))} a month.
                    </>
                  ) : (
                    LATE_JOINER_CAVEAT
                  )}
                </p>
              </div>

              <p className={panel + " text-callout text-ink-muted"}>
                Published 2027 table: {priced.plan.rateCardVersion}, effective{" "}
                {formatRateDate(priced.plan.effectiveFrom)}.{" "}
                <a
                  href={priced.plan.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-mini text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  Open the scheme table (opens in a new tab)
                </a>
                .
              </p>

              <Disclosure
                label="Before you switch"
                className="border-t border-line"
                triggerClassName="py-3 text-headline text-ink"
                contentClassName="pb-2"
              >
                <p className="text-body text-ink-muted">
                  These tables start on 1 January 2027. The desk holds no sourced switch cut-off
                  date for your scheme, so it is not stated here: ask the scheme for the cut-off,
                  waiting periods and late-joiner position before you move.
                </p>
              </Disclosure>

              {priced.questions.length > 0 && (
                <Disclosure
                  label="Ask the scheme"
                  className="border-t border-line"
                  triggerClassName="py-3 text-headline text-ink"
                  contentClassName="flex flex-col gap-2 pb-2"
                >
                  <ul className="flex list-disc flex-col gap-1.5 pl-5 text-body text-ink-muted">
                    {priced.questions.map((question) => (
                      <li key={question}>{question}</li>
                    ))}
                  </ul>
                  <div>
                    <button
                      type="button"
                      className={smallAction}
                      onClick={() => void copyQuestions(priced.questions)}
                    >
                      {copied === "questions" ? (
                        <Check aria-hidden className="size-4" />
                      ) : (
                        <Copy aria-hidden className="size-4" />
                      )}
                      {copied === "questions" ? "Questions copied" : "Copy questions checklist"}
                    </button>
                  </div>
                </Disclosure>
              )}

              <div className="flex flex-col gap-2">
                <h3 className="text-headline font-semibold text-ink">
                  Other plans in these published tables
                </h3>
                <p className="text-body text-ink-muted">
                  Same household, {renewalHouseholdLabel(priced.adults, priced.children)}. These are
                  table figures, not recommendations, and the catch leads each one.
                </p>
                <ul className="flex flex-col divide-y divide-line">
                  {priced.alternatives.map((alt) => (
                    <li key={alt.planId} className="py-3">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                        <h4 className="text-body font-semibold text-ink">
                          {alt.scheme} {alt.plan}
                        </h4>
                        <p className="figure text-body font-semibold tabular-nums text-ink">
                          {formatZar(alt.monthlyZar)} a month
                        </p>
                      </div>
                      <p className="text-subhead text-secondary-label">
                        {alternativeDelta(alt.monthlyChangeCents)} in 2027.
                      </p>
                      <HouseholdCatch text={alt.finePrintCatch} dependants={priced.children} />
                    </li>
                  ))}
                </ul>
              </div>
            </motion.div>
          )}

          {result?.status === "not-in-tables" && (
            <motion.div
              key="not-in-tables"
              initial={reduce ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reduce ? 0 : duration.short, ease: ease.out }}
              className="flex flex-col gap-5"
            >
              <div className="flex flex-col gap-2">
                <h2
                  id={headingId + "-result"}
                  className="text-balance text-title-2 font-semibold text-ink"
                >
                  Your plan is not in these tables
                </h2>
                <div className={panel + " flex flex-col gap-2.5"}>
                  <EditorialSpot variant="not-found" />
                  <p className="text-body text-ink">
                    So the desk cannot state the 2027 increase for your plan. You said you pay{" "}
                    {formatZar(result.currentMonthlyZar)} a month for{" "}
                    {renewalHouseholdLabel(result.adults, result.children)}. What it can do is show
                    the published 2027 tables it holds for the same household.
                  </p>
                </div>
              </div>
              {result.children > 0 && result.childAges === undefined && (
                <p className="text-footnote text-ink-muted">
                  Child ages were not given, so every child is priced at the child rate. Check each
                  plan&apos;s child age limit before switching.
                </p>
              )}
              <p className="text-footnote text-ink-muted">{LATE_JOINER_CAVEAT}</p>
              <div className="flex flex-col gap-3">
                <h3 className="text-callout font-semibold text-ink">
                  Published 2027 tables for this household
                </h3>
                <p className="text-body text-ink-muted">
                  These are table figures, not recommendations, and the catch leads each one.
                </p>
                <ul className="flex flex-col divide-y divide-line">
                  {result.alternatives.map((alt) => (
                    <li key={alt.planId} className="py-3">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                        <h4 className="text-body font-semibold text-ink">
                          {alt.scheme} {alt.plan}
                        </h4>
                        <p className="figure text-body font-semibold tabular-nums text-ink">
                          {formatZar(alt.monthlyZar)} a month
                        </p>
                      </div>
                      <p className="text-subhead text-secondary-label">
                        {alternativeDelta(alt.monthlyChangeCents)} in 2027.
                      </p>
                      <HouseholdCatch text={alt.finePrintCatch} dependants={result.children} />
                    </li>
                  ))}
                </ul>
              </div>
              <Disclosure
                label="Ask the scheme"
                className="border-t border-line"
                triggerClassName="py-3 text-headline text-ink"
                contentClassName="flex flex-col gap-2 pb-2"
              >
                <ul className="flex list-disc flex-col gap-1.5 pl-5 text-body text-ink-muted">
                  {result.questions.map((question) => (
                    <li key={question}>{question}</li>
                  ))}
                </ul>
                <div>
                  <button
                    type="button"
                    className={smallAction}
                    onClick={() => void copyQuestions(result.questions)}
                  >
                    {copied === "questions" ? (
                      <Check aria-hidden className="size-4" />
                    ) : (
                      <Copy aria-hidden className="size-4" />
                    )}
                    {copied === "questions" ? "Questions copied" : "Copy questions checklist"}
                  </button>
                </div>
              </Disclosure>
            </motion.div>
          )}

          {shareable && packText && shareResult && (
            <div className="flex flex-col gap-3">
              <h3 className="text-callout font-semibold text-ink">Take it to your partner</h3>
              <p className="text-body text-ink-muted">
                The switch pack carries this check only, with a link to the renewal check. No
                account and no phone number.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={
                    copied === "pack" ? (
                      <Check aria-hidden className="size-4" />
                    ) : (
                      <Copy aria-hidden className="size-4" />
                    )
                  }
                  onClick={() => void copyShareText(packText)}
                >
                  {copied === "pack" ? "Copied" : "Copy switch pack"}
                </Button>
                {canNativeShare && (
                  <button
                    type="button"
                    className={smallAction}
                    onClick={() => void sharePackText(packText)}
                  >
                    Share switch pack
                  </button>
                )}
                <button type="button" className={smallAction} onClick={() => window.print()}>
                  Print or save as PDF
                </button>
                <button
                  type="button"
                  aria-expanded={showPreview}
                  onClick={() => setShowPreview((open) => !open)}
                  className="inline-flex min-h-11 items-center rounded-control px-2 text-footnote font-semibold text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  {showPreview ? "Hide switch pack preview" : "Preview switch pack"}
                </button>
                {BET_WHATSAPP && origin && (
                  <a
                    href={buildRenewalWhatsAppUrl(shareText, origin)}
                    target="_blank"
                    rel="noreferrer"
                    className={smallAction}
                  >
                    Share on WhatsApp
                  </a>
                )}
              </div>
              <p role="status" className="text-footnote text-ink-muted">
                {notice}
              </p>
              {showPreview && (
                <motion.pre
                  aria-label="Switch pack text"
                  tabIndex={0}
                  initial={reduce ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: reduce ? 0 : duration.micro, ease: ease.out }}
                  className="max-h-64 overflow-auto whitespace-pre-wrap rounded-row border border-line bg-inset px-3 py-2.5 text-callout text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  {packText}
                </motion.pre>
              )}
            </div>
          )}
        </section>

        {shareable && packText && shareResult && (
          <div
            data-print-hide
            className="sticky bottom-0 z-20 -mx-5 flex items-center gap-2 border-t border-line/50 bg-page/80 px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5 backdrop-blur-xl saturate-150 sm:hidden print:hidden"
          >
            <button
              type="button"
              onClick={() => void copyShareText(packText)}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full bg-ink px-4 text-footnote font-semibold text-canvas transition-transform duration-micro ease-ui active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              {copied === "pack" ? (
                <Check aria-hidden className="size-4" />
              ) : (
                <Copy aria-hidden className="size-4" />
              )}
              {copied === "pack" ? "Copied pack" : "Copy pack"}
            </button>
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" })}
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-inset px-4 text-footnote font-semibold text-ink transition-transform duration-micro ease-ui active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Edit inputs
            </button>
          </div>
        )}
      </div>

      {printing && shareable && packText && shareResult && (
        <section aria-label="Printable switch pack" className="renewal-print-sheet">
          <p className="text-caption font-semibold text-ink">QuoteDesk renewal check</p>
          <pre className="mt-2 whitespace-pre-wrap font-sans text-body text-ink">{packText}</pre>
          {shareResult.questions.length > 0 && (
            <pre className="mt-4 whitespace-pre-wrap font-sans text-body text-ink">
              {renewalQuestionsChecklist(shareResult.questions)}
            </pre>
          )}
        </section>
      )}
    </div>
  );
}

export default RenewalCheck;
