"use client";
import { signal } from "@/lib/quality";

import { useContext, useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { ArrowLeft } from "@phosphor-icons/react/dist/csr/ArrowLeft";
import { ArrowRight } from "@phosphor-icons/react/dist/csr/ArrowRight";
import { Check } from "@phosphor-icons/react/dist/csr/Check";
import { PencilSimple } from "@phosphor-icons/react/dist/csr/PencilSimple";
import { WarningCircle } from "@phosphor-icons/react/dist/csr/WarningCircle";
import { X } from "@phosphor-icons/react/dist/csr/X";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { BylineBrand } from "@/components/ReplyByline";
import { Button } from "@/components/ui/Button";
import { ActiveIntake, useIntake } from "@/components/quote-context";
import { formatZar } from "@/lib/engine/money";
import {
  ageFromDateOfBirth,
  deriveSteps,
  FIELDS,
  isPickerField,
  choiceLabel,
  formatIsoDateLong,
  parseSentenceDetails,
  suggestedMonthlyBudgetZar,
  validateStep,
  type FieldId,
  type IntakeAnswers,
  type IntakeValue,
} from "@/lib/intake";
import { duration, ease, press, spring, staggerDelay } from "@/lib/motion";
import { readRand, termOptions } from "@/lib/entry-values";
import { INTAKE_IMPORT_FIELDS, parseIntakeImport } from "@/lib/intake-import";
import { readRenewalText } from "@/lib/renewal-import";
import { FieldHint } from "@/components/ui/FieldHint";

import { IntakeField } from "./IntakeField";
import { IntakeMic } from "./IntakeMic";
import { useIntakeDraft } from "./useIntakeDraft";
import { spokenNumberToValue } from "@/lib/spoken-number";

/** Profile values already set in this tab, for the fields this card asks. Defaults that were never chosen (0 children, 1 adult) stay unanswered. */
function seedFromProfile(
  profile: ReturnType<typeof useIntake>["profile"],
  fields: readonly FieldId[],
): IntakeAnswers {
  if (!profile) return {};
  const seeded: IntakeAnswers = {};
  for (const id of fields) {
    const key = FIELDS[id]?.profileKey;
    if (!key) continue;
    const raw = profile[key];
    if (id === "dateOfBirth" && typeof raw === "string" && raw) seeded.dateOfBirth = raw;
    else if (id === "monthlyIncome" && typeof raw === "number" && raw > 0)
      seeded.monthlyIncome = raw;
    else if (id === "province" && typeof raw === "string" && raw) seeded.province = raw;
    else if (id === "children" && typeof raw === "number" && raw > 0) seeded.children = raw;
    else if (id === "adults" && typeof raw === "number" && raw > 1) seeded.adults = raw;
    else if (id === "chronicSpend" && typeof raw === "number" && raw > 0) seeded.chronicSpend = raw;
    else if (id === "selfEmployed" && raw === true) seeded.selfEmployed = true;
  }
  // The ages control counts its inputs from the children answer, so a card
  // that asks only for child ages still needs the count as context.
  if (
    fields.includes("childAges") &&
    typeof profile.children === "number" &&
    profile.children > 0
  ) {
    seeded.children = profile.children;
  }
  return seeded;
}

/**
 * Values the person's prompt already stated, over the profile seed: what they
 * just said wins over what an earlier turn saved. They are context, not
 * steps: the counts stay out of the questions but feed the controls that
 * depend on them, such as how many child-age inputs to show.
 */
function seedFromStated(
  profile: ReturnType<typeof useIntake>["profile"],
  fields: readonly FieldId[],
  stated?: IntakeAnswers,
): IntakeAnswers {
  const seeded = seedFromProfile(profile, fields);
  if (!stated) return seeded;
  for (const [rawId, value] of Object.entries(stated)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value) && value.length === 0) continue;
    (seeded as Record<string, unknown>)[rawId] = value;
  }
  return seeded;
}

/** Answers a dependent step reads, kept even when they are not steps themselves. */
const DEPENDENT_CONTEXT: Partial<Record<FieldId, readonly FieldId[]>> = {
  childAges: ["children"],
  loanTerm: ["loanAmount"],
};

function formatAnswer(
  id: FieldId | "ageYears",
  value: IntakeValue,
  answers?: IntakeAnswers,
): string {
  if (id === "ageYears") {
    return typeof value === "number" ? `Age ${value}` : String(value ?? "Not provided");
  }
  if (id === "dateOfBirth" && (value === undefined || value === null || value === "")) {
    if (typeof answers?.ageYears === "number") {
      return `Age ${answers.ageYears} (no date of birth given)`;
    }
  }
  if (value === undefined || value === null || value === "") return "Not provided";

  if (id === "dateOfBirth") {
    const text = String(value);
    try {
      return `${formatIsoDateLong(text)}, age ${ageFromDateOfBirth(text)}`;
    } catch {
      return text;
    }
  }
  if (
    id === "monthlyIncome" ||
    id === "chronicSpend" ||
    id === "sumInsured" ||
    id === "loanAmount" ||
    id === "cardBalance" ||
    id === "cardPayment" ||
    id === "cardLimit"
  ) {
    return formatZar(Number(value));
  }
  if (id === "children") {
    const count = Number(value);
    return `${count} ${count === 1 ? "child" : "children"}`;
  }
  if (id === "adults") {
    const count = Number(value);
    return `${count} ${count === 1 ? "adult" : "adults"}`;
  }
  if (id === "childAges") {
    if (!Array.isArray(value) || value.length === 0) return "Not provided";
    return value
      .map((age, index) => `Child ${index + 1}: ${typeof age === "number" ? age : "no age"}`)
      .join(", ");
  }
  if (isPickerField(id)) return choiceLabel(id, value) ?? String(value);
  if (id === "loanTerm") return `${Number(value)} months`;
  if (id === "selfEmployed") return value === true ? "Yes" : "No";
  return String(value);
}

const stepVariants = {
  enter: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? 22 : -22,
  }),
  center: {
    opacity: 1,
    x: 0,
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? -22 : 22,
    // The system's response snaps; only the arrival is allowed to spring.
    transition: { duration: duration.micro, ease: ease.out },
  }),
};

/**
 * The inline intake card: directional one-question-per-step flow, review list,
 * and submit. Answers stay in local state and a sessionStorage draft, never in
 * the spec state.
 */
export function IntakeCard({
  title,
  intro,
  fields,
}: {
  title: string;
  intro?: string;
  fields: FieldId[];
  submitLabel: string;
}) {
  const { chatId, messageId, onSubmit, onDecline, profile, busy, stated, refillText } = useIntake();
  const active = useContext(ActiveIntake);
  const picker = fields.find(isPickerField);
  const [typing, setTyping] = useState(false);
  const draftKey = chatId && messageId ? `truequote.intake.${chatId}.${messageId}` : null;
  const safeFields = fields.filter((id) => Boolean(FIELDS[id]));
  const {
    answers,
    setAnswers,
    step,
    setStep,
    phase,
    setPhase,
    submitted,
    setSubmitted,
    declined,
    setDeclined,
    clear,
    savedAt,
    pendingResume,
    resumeDraft,
    dismissResume,
  } = useIntakeDraft(draftKey, seedFromStated(profile, safeFields, stated));
  const profileSeed = seedFromProfile(profile, safeFields);
  const statedSeed = stated ?? {};
  const steps = deriveSteps(safeFields, answers);
  // Answers that are context rather than steps (counts the prompt already
  // stated), shown on review so nothing inferred rides along invisibly.
  const contextEntries = (Object.keys(answers) as FieldId[]).filter(
    (id) => Boolean(FIELDS[id] && answers[id] !== undefined) && !steps.includes(id),
  );
  const lastIndex = Math.max(steps.length - 1, 0);
  const stepIndex = Math.min(Math.max(step, 0), lastIndex);
  const currentId = phase === "form" ? steps[stepIndex] : undefined;
  const selectedLabel = picker && choiceLabel(picker, answers[picker]);
  const comparisonTitle = selectedLabel
    ? selectedLabel + (picker === "insuranceProduct" ? " cover" : "")
    : title;
  const picking = currentId && isPickerField(currentId);
  const productQuestion = selectedLabel ?? refillText;
  const currentValue = currentId ? answers[currentId] : undefined;
  const { min, max } = termOptions(productQuestion);
  const checkField = (id: FieldId, value: IntakeValue) =>
    id === "loanTerm" && typeof value === "number" && (value < min || value > max)
      ? { message: "Enter a term between " + min + " and " + max + " months." }
      : validateStep(id, value, answers);
  const error = currentId ? checkField(currentId, currentValue) : null;
  const [attempted, setAttempted] = useState(false);
  // Shown when the desk refused a send because a run is in flight: the card
  // stays open either way, but the tap must say why nothing left.
  const [busyNotice, setBusyNotice] = useState(false);
  const [direction, setDirection] = useState(1);
  const showError = attempted && error;
  // One-line sentence fill (A1) and the all-steps fallback (A4).
  const [sentenceOpen, setSentenceOpen] = useState(false);
  const [sentenceText, setSentenceText] = useState("");
  const [sentenceError, setSentenceError] = useState("");
  const [sentenceRead, setSentenceRead] = useState<
    Array<{ id: FieldId | "ageYears"; value: IntakeValue }>
  >([]);
  const [editAll, setEditAll] = useState(false);
  const [preferAge, setPreferAge] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [resumedNotice, setResumedNotice] = useState(false);
  // D2: paste or upload a quote/letter/policy right inside the step, confirm
  // each parsed figure, then apply it to its field.
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [importBusy, setImportBusy] = useState(false);
  const [importError, setImportError] = useState("");
  const [importNote, setImportNote] = useState("");
  const [importMatches, setImportMatches] = useState<
    Array<{ field: FieldId; label: string; draft: string }>
  >([]);
  const [importRead, setImportRead] = useState<Array<{ id: FieldId; value: IntakeValue }>>([]);
  const [ageMicNote, setAgeMicNote] = useState("");
  const ageOnly = answers.dateOfBirth === undefined && typeof answers.ageYears === "number";
  const ageMode = currentId === "dateOfBirth" && (ageOnly || preferAge);
  // Any seeded answer that still matches its source, so the provenance banner
  // only appears while inferred values are actually riding along.
  const answerRecord = answers as Record<string, IntakeValue>;
  const statedRecord = statedSeed as Record<string, IntakeValue>;
  const profileRecord = profileSeed as Record<string, IntakeValue>;
  const seededIds = Object.keys(answerRecord).filter((id) => {
    const value = answerRecord[id];
    if (value === undefined) return false;
    if (
      statedRecord[id] !== undefined &&
      JSON.stringify(statedRecord[id]) === JSON.stringify(value)
    )
      return true;
    if (
      profileRecord[id] !== undefined &&
      JSON.stringify(profileRecord[id]) === JSON.stringify(value)
    )
      return true;
    return false;
  });
  const hasProvenance = seededIds.length > 0 && !bannerDismissed;
  const sourceLabel = (id: string): string | null => {
    const value = answerRecord[id];
    if (value === undefined) return null;
    if (id === "dateOfBirth" && ageOnly) return "your age, no date of birth";
    if (
      statedRecord[id] !== undefined &&
      JSON.stringify(statedRecord[id]) === JSON.stringify(value)
    )
      return "from your message";
    if (
      profileRecord[id] !== undefined &&
      JSON.stringify(profileRecord[id]) === JSON.stringify(value)
    )
      return "saved detail";
    if (sentenceRead.some((item) => item.id === id)) return "from your sentence";
    if (
      importRead.some(
        (item) => item.id === id && JSON.stringify(item.value) === JSON.stringify(value),
      )
    )
      return "from your quote or letter";
    return null;
  };

  const reduce = useReducedMotion();
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const errorId = `${baseId}-error`;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const focusKey = `${phase}:${stepIndex}`;
  const lastFocusKey = useRef(focusKey);
  // Declining is a local dead end: the card stops asking and sends nothing it
  // would have had to guess. The state lives in the persisted draft (useIntakeDraft),
  // so a reload shows the same collapsed card instead of a fresh form.

  const sectionRef = useRef<HTMLElement>(null);

  // The refusal that raised the notice has cleared once the desk is idle:
  // retire the message so a later send is not explained by a stale busy run.
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- clearing a stale refusal notice when the desk idles
    if (!busy) setBusyNotice(false);
  }, [busy]);

  useEffect(() => {
    if (lastFocusKey.current === focusKey) return;
    lastFocusKey.current = focusKey;
    headingRef.current?.focus();
    // Reveal the step's controls above the docked composer (the section's
    // scroll margin reserves that height), instead of leaving the primary
    // button sitting under the frosted bar until the person scrolls.
    sectionRef.current?.scrollIntoView?.({ block: "nearest" });
  }, [focusKey]);

  const patchAnswers = (
    changes: Partial<IntakeAnswers> & Record<string, unknown>,
    preserve?: readonly FieldId[],
  ) => {
    setBusyNotice(false);
    setAnswers((previous) => {
      const next: IntakeAnswers = { ...previous };
      const previousRecord = previous as Record<string, unknown>;
      for (const [id, value] of Object.entries(changes)) {
        if ((id === "loanProduct" || id === "creditProduct") && value !== previousRecord[id]) {
          delete next.loanAmount;
          delete next.loanTerm;
        }
        if (id === "dateOfBirth" && value !== undefined && value !== null && value !== "") {
          delete next.ageYears;
        }
        if (id === "ageYears" && value !== undefined && value !== null && value !== "") {
          delete next.dateOfBirth;
        }
        if (value === undefined || value === null || value === "") {
          delete (next as Record<string, unknown>)[id];
        } else (next as Record<string, unknown>)[id] = value;
      }

      const nextSteps = deriveSteps(safeFields, next);
      const keep = new Set<FieldId>(nextSteps);
      for (const stepId of nextSteps) {
        for (const contextId of DEPENDENT_CONTEXT[stepId] ?? []) keep.add(contextId);
      }
      // Values the prompt already stated are context too: they ride along on
      // submit instead of being dropped the first time a step is answered.
      for (const key of Object.keys(stated ?? {}) as FieldId[]) keep.add(key);
      if (keep.has("dateOfBirth")) keep.add("ageYears" as FieldId);
      for (const id of preserve ?? []) keep.add(id);
      for (const key of Object.keys(next) as FieldId[]) {
        if (!keep.has(key)) delete next[key];
      }
      // Reducing the child count must shrink the stored ages with it: the ages control
      // renders only the first `children` inputs, so a longer stored list would fail
      // validation against a visibly complete step with no way to see why.
      if (Array.isArray(next.childAges) && typeof next.children === "number") {
        if (next.childAges.length > next.children) {
          next.childAges = next.childAges.slice(0, next.children);
        }
      }
      return next;
    });
  };

  const setAnswer = (id: FieldId | "ageYears", value: IntakeValue) => {
    patchAnswers({ [id]: value });
  };

  /** Neutral household shortcuts: set counts only, then ask child ages and date of birth. */
  const applyHousehold = (adults: number, children: number) => {
    patchAnswers({ adults, children });
  };

  /** A1: read one sentence into the card's own fields and show removable chips. */
  const applySentence = () => {
    const text = sentenceText.trim();
    if (!text) {
      setSentenceError("Type a sentence first, or close this and answer the steps.");
      return;
    }
    const parsed = parseSentenceDetails(text, safeFields);
    const entries = (Object.entries(parsed) as Array<[FieldId | "ageYears", IntakeValue]>).filter(
      ([, value]) =>
        value !== undefined &&
        value !== null &&
        value !== "" &&
        !(Array.isArray(value) && value.length === 0),
    );
    if (entries.length === 0) {
      setSentenceError(
        "Nothing was read from that sentence. Try a figure with its role, like 'cover R350 000' or '2 adults, children 5 and 8'.",
      );
      return;
    }
    // The parsed fields are kept even before a dependent step is reached.
    patchAnswers(
      Object.fromEntries(entries) as Partial<IntakeAnswers> & Record<string, unknown>,
      entries.map(([id]) => id as FieldId),
    );
    setSentenceRead((previous) => {
      const merged = new Map(previous.map((item) => [item.id, item]));
      for (const [id, value] of entries) merged.set(id, { id, value });
      return [...merged.values()];
    });
    setSentenceError("");

    // The sentence often answers the step on screen. Move to the first
    // unanswered step instead of leaving a completed field with no input.
    const nextAnswers: IntakeAnswers = { ...answers };
    const before = answers as Record<string, unknown>;
    for (const [id, value] of entries) {
      if ((id === "loanProduct" || id === "creditProduct") && value !== before[id]) {
        delete nextAnswers.loanAmount;
        delete nextAnswers.loanTerm;
      }
      if (id === "dateOfBirth") delete nextAnswers.ageYears;
      if (id === "ageYears") delete nextAnswers.dateOfBirth;
      (nextAnswers as Record<string, unknown>)[id] = value;
    }
    if (currentId) {
      const nextSteps = deriveSteps(safeFields, nextAnswers);
      const candidateError = (id: FieldId) => {
        const value = nextAnswers[id];
        if (id === "loanTerm" && typeof value === "number" && (value < min || value > max)) {
          return { message: "Enter a term between " + min + " and " + max + " months." };
        }
        return validateStep(id, value, nextAnswers);
      };
      const currentValid = nextSteps.includes(currentId) && candidateError(currentId) === null;
      if (currentValid) {
        const missing = nextSteps.findIndex((id) => candidateError(id) !== null);
        setAttempted(false);
        setDirection(1);
        if (missing === -1) setPhase("review");
        else setStep(missing);
      }
    }
  };

  const resumeSavedDraft = () => {
    const draft = resumeDraft();
    if (!draft) return;
    const nextSteps = deriveSteps(safeFields, draft.answers);
    const missing = nextSteps.findIndex(
      (id) => validateStep(id, draft.answers[id], draft.answers) !== null,
    );
    if (draft.phase === "review" && missing === -1) {
      setPhase("review");
    } else {
      setPhase("form");
      setStep(missing === -1 ? Math.max(nextSteps.length - 1, 0) : missing);
    }
    setResumedNotice(true);
  };

  const startFresh = () => {
    clear();
    setAnswers({});
    setStep(0);
    setPhase("form");
    setSentenceRead([]);
    setEditAll(false);
    setAttempted(false);
    setPreferAge(false);
    setBannerDismissed(true);
    setResumedNotice(false);
    setImportOpen(false);
    setImportText("");
    setImportError("");
    setImportNote("");
    setImportMatches([]);
    setImportRead([]);
  };

  const readImport = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) {
      setImportError("Paste the text or choose a document first.");
      return;
    }
    const result = parseIntakeImport(trimmed, safeFields);
    if (result.matches.length === 0) {
      setImportMatches([]);
      setImportError(
        result.ambiguous.length > 0
          ? "More than one figure was found for the same field. Type that figure in the step instead."
          : "No labelled figures matched this card. Look for labels like balance, sum insured or monthly repayment, or type the figure in the step.",
      );
      setImportNote("");
      return;
    }
    setImportMatches(result.matches.map((match) => ({ ...match, draft: String(match.value) })));
    setImportError("");
    setImportNote(
      result.ambiguous.length > 0
        ? `Read on this device. More than one figure was found for some fields, so those were left out. Nothing is applied until you choose Use.`
        : "Read on this device. Nothing is applied until you choose Use.",
    );
  };

  const importFile = async (file: File | undefined) => {
    if (!file) return;
    setImportBusy(true);
    setImportError("");
    setImportNote("Reading on this device...");
    try {
      const text = await readRenewalText(file, (message) => setImportNote(message));
      setImportText(text);
      readImport(text);
    } catch (err) {
      setImportMatches([]);
      setImportNote("");
      setImportError(
        err instanceof Error && err.message === "scan-permission"
          ? "The on-device reader could not start on this device. Paste the text instead."
          : "Could not read that file. Choose a photo, PDF, TXT or CSV, or paste the text instead.",
      );
    } finally {
      setImportBusy(false);
    }
  };

  const confirmImportRow = (index: number) => {
    const row = importMatches[index];
    if (!row) return;
    const value = row.field === "loanTerm" ? Number(row.draft.trim()) : readRand(row.draft);
    if (value === null || !Number.isFinite(value) || value <= 0) {
      setImportError("Enter a valid figure, or dismiss this row.");
      return;
    }
    patchAnswers({ [row.field]: value } as Partial<IntakeAnswers> & Record<string, unknown>, [
      row.field,
    ]);
    setImportRead((previous) => {
      const merged = new Map(previous.map((item) => [item.id, item]));
      merged.set(row.field, { id: row.field, value });
      return [...merged.values()];
    });
    const remaining = importMatches.filter((_, itemIndex) => itemIndex !== index);
    setImportMatches(remaining);
    setImportError("");
    setImportNote("");
    if (remaining.length === 0) {
      setImportOpen(false);
      setImportText("");
    }
  };

  const sentenceLabel = (id: FieldId | "ageYears") =>
    id === "ageYears" ? "Age" : (FIELDS[id]?.label ?? id);
  const householdChips =
    safeFields.includes("adults") &&
    safeFields.includes("children") &&
    (currentId === "adults" || currentId === "children");

  const reviewing = useRef(false);
  const advance = () => {
    if (declined) return;
    setAttempted(true);
    if (!currentId || error) {
      requestAnimationFrame(() => {
        const box = headingRef.current?.parentElement;
        (
          box?.querySelector<HTMLElement>('[aria-invalid="true"]') ??
          box?.querySelector<HTMLElement>("input,button")
        )?.focus();
      });
      return;
    }
    const kind =
      currentId === "loanTerm"
        ? "term"
        : FIELDS[currentId].control === "money"
          ? "money"
          : "detail";
    if (currentValue !== undefined) signal(`${kind}-${attempted ? "corrected" : "accepted"}`);
    setAttempted(false);
    setDirection(1);
    if (reviewing.current) {
      const missing = steps.findIndex((id) => checkField(id, answers[id]) !== null);
      if (missing === -1) {
        reviewing.current = false;
        setPhase("review");
      } else setStep(missing);
      return;
    }
    if (stepIndex < steps.length - 1) setStep(stepIndex + 1);
    else setPhase("review");
  };

  const back = () => {
    if (declined || submitted) return;
    setAttempted(false);
    setDirection(-1);
    if (phase === "review") {
      setPhase("form");
      setStep(lastIndex);
      return;
    }
    if (stepIndex > 0) setStep(stepIndex - 1);
  };

  const editStep = (index: number) => {
    if (declined || submitted) return;
    setAttempted(false);
    setDirection(-1);
    reviewing.current = true;
    setStep(index);
    setPhase("form");
  };

  const allValid = steps.every((id) => checkField(id, answers[id]) === null);

  const submit = () => {
    if (submitted || declined || !allValid) return;
    // The desk refuses while another turn streams (returns false): the card then stays
    // open and unsent rather than collapsing onto answers that never left, and the
    // notice says so instead of letting the tap look dead. On acceptance
    // the draft is kept, marked sent, so a reload cannot send them a second time.
    if (onSubmit(answers) === false) {
      setBusyNotice(true);
      return;
    }
    setBusyNotice(false);
    setSubmitted(true);
  };

  const decline = () => {
    if (declined || submitted) return;
    if (onDecline?.() === false) {
      setBusyNotice(true);
      return;
    }
    clear();
    setAnswers({});
    setDeclined(true);
  };

  // Keyboard-driven advances (Enter in a field, Space/Enter on the step
  // buttons) land instantly; pointer advances keep the spring slide. The
  // capture handlers on the section root set this before the change renders.
  const [keyboardAdvance, setKeyboardAdvance] = useState(false);
  const stepTransition = reduce
    ? { duration: duration.micro, ease: ease.out }
    : keyboardAdvance
      ? { duration: 0 }
      : spring.gentle;

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.nativeEvent.isComposing) return;
    const target = event.target as HTMLElement;
    const typingTarget =
      target.tagName === "INPUT" ||
      target.tagName === "TEXTAREA" ||
      target.tagName === "SELECT" ||
      target.isContentEditable;
    if (!typingTarget && currentId) {
      if (event.key === "Backspace" || (event.altKey && event.key === "ArrowLeft")) {
        event.preventDefault();
        back();
        return;
      }
      // Number keys pick the visible choice on short choice steps (F5).
      if (/^[1-5]$/.test(event.key)) {
        if (currentId === "selfEmployed") {
          event.preventDefault();
          setAnswer("selfEmployed", event.key === "1");
          return;
        }
        if (currentId === "loanTerm") {
          const choice = termOptions(productQuestion).choices[Number(event.key) - 1];
          if (choice) {
            event.preventDefault();
            setAnswer("loanTerm", choice);
            return;
          }
        }
      }
    }
    if (event.key !== "Enter" || event.shiftKey) return;
    if (target.tagName !== "INPUT") return;
    event.preventDefault();
    setKeyboardAdvance(true);
    advance();
  };

  // The loan term appears once a valid amount is entered. Keep the
  // progress and action stable while a person types the first digit.
  const stepCount =
    steps.length + Number(currentId === "loanAmount" && !steps.includes("loanTerm"));
  const progress = ((stepIndex + 1) / Math.max(stepCount, 1)) * 100;
  // An optional step left blank is a choice, not an unfinished answer, so the
  // primary control says what it will do. Nothing is hidden: the decline link
  // stays below the card.
  const currentEmpty =
    currentValue === undefined ||
    currentValue === null ||
    currentValue === "" ||
    (Array.isArray(currentValue) && currentValue.length === 0);
  const canSkip = Boolean(currentId && !FIELDS[currentId].required && currentEmpty);

  // Once the answers are sent (or the person declines), the card has done its
  // work: it collapses to one line in the transcript instead of keeping the
  // whole form on screen above the answer it produced. The shared values
  // themselves ride in the transcript's details summary beside it.
  if (submitted || declined) {
    return (
      <motion.section
        aria-labelledby={titleId}
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10 }}
        animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
        transition={spring.gentle}
        className="flex w-full max-w-[36rem] flex-wrap items-center gap-x-2 gap-y-1 py-1"
      >
        <h2 id={titleId} className="flex items-center gap-2 text-callout font-semibold text-ink">
          <Check aria-hidden className="size-4 shrink-0 text-verify" weight="bold" />
          {comparisonTitle}
        </h2>
        <p role="status" className="text-footnote text-ink-muted">
          {declined
            ? "Details skipped. Nothing was priced from this card."
            : "Shared for this comparison."}
        </p>
      </motion.section>
    );
  }

  const controls = (
    <motion.section
      ref={sectionRef}
      onPointerDownCapture={() => setKeyboardAdvance(false)}
      onKeyDownCapture={(event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key === "Enter" || event.key === " ") setKeyboardAdvance(true);
      }}
      aria-labelledby={titleId}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10 }}
      animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
      transition={spring.gentle}
      // relative + z-10: the date/select popovers open upward over the
      // previous turn when the field sits low, and the card's own stacking
      // level must carry them above it (measured: the user bubble otherwise
      // paints over the popover header). Still below the desk header (z-40)
      // and dock (z-20), which the popover fit math treats as occluders.
      className="relative z-10 flex w-full scroll-mb-44 flex-col gap-3 text-body"
    >
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <h2
            id={titleId}
            className={picking ? "sr-only" : "text-footnote font-medium text-ink-muted"}
          >
            {comparisonTitle}
          </h2>
          {currentId && (stepCount > 1 || !FIELDS[currentId].required) && (
            <p className="flex items-center gap-2 text-caption tabular-nums text-ink-muted">
              {stepCount > 1 && (
                <span>
                  Step {stepIndex + 1} of {stepCount}
                </span>
              )}
              {!FIELDS[currentId].required && <span>Optional</span>}
            </p>
          )}
        </div>
        {phase === "form" && stepCount > 1 && (
          <div
            role="progressbar"
            aria-label="Details progress"
            aria-valuemin={1}
            aria-valuemax={stepCount}
            aria-valuenow={stepIndex + 1}
            className="h-1 overflow-hidden rounded-full bg-inset"
          >
            <motion.div
              className="h-full origin-left rounded-full bg-ink"
              animate={{ scaleX: progress / 100 }}
              transition={reduce ? { duration: 0 } : spring.snappy}
            />
          </div>
        )}
        {intro && <FieldHint label={comparisonTitle} text={intro} />}
      </header>

      {pendingResume && !submitted && !declined && (
        <div
          role="status"
          className="flex flex-col gap-2 rounded-row border border-line bg-inset p-3 text-footnote text-ink"
        >
          <p>Pick up your saved {title.toLowerCase()} details?</p>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              onClick={resumeSavedDraft}
              className="min-h-11 rounded-full px-3 text-callout font-semibold"
            >
              Resume
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                dismissResume();
                setResumedNotice(false);
              }}
              className="min-h-11 px-3 text-callout"
            >
              Start fresh
            </Button>
          </div>
        </div>
      )}

      {resumedNotice && (
        <p role="status" className="text-footnote text-ink-muted">
          Picked up where you left off.
        </p>
      )}

      {hasProvenance && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-row border border-line/60 bg-inset px-3 py-2 text-footnote text-ink-muted"
        >
          <span>We filled some answers from your message and details saved on this device.</span>
          <span className="flex items-center gap-1">
            <button
              type="button"
              className="min-h-11 rounded-control px-2 text-caption font-medium text-ink underline-offset-4 [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              onClick={() => {
                setDirection(1);
                setEditAll(false);
                setPhase("review");
              }}
            >
              Review answers
            </button>
            <button
              type="button"
              className="min-h-11 rounded-control px-2 text-caption font-medium text-ink-muted underline-offset-4 [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              onClick={startFresh}
            >
              Start fresh
            </button>
          </span>
        </div>
      )}

      {sentenceRead.length > 0 && (
        <div className="flex flex-col gap-1.5 rounded-row border border-line/60 bg-inset px-3 py-2 text-footnote">
          <p className="text-caption text-ink-subtle">
            We read these from your sentence. Nothing is priced until you continue.
          </p>
          <div className="flex flex-wrap gap-1.5">
            {sentenceRead.map(({ id, value }) => (
              <span
                key={id}
                className="inline-flex min-h-11 items-center gap-1 rounded-control border border-line bg-shell pl-3 pr-1 text-callout text-ink"
              >
                <span>
                  {sentenceLabel(id)}: {formatAnswer(id, value, answers)}
                </span>
                <button
                  type="button"
                  aria-label={`Remove ${sentenceLabel(id)}`}
                  className="inline-flex size-11 items-center justify-center rounded-full text-ink-muted [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  onClick={() => {
                    setSentenceRead((previous) => previous.filter((item) => item.id !== id));
                    patchAnswers({ [id]: undefined });
                  }}
                >
                  <X aria-hidden className="size-4" weight="bold" />
                </button>
              </span>
            ))}
          </div>
        </div>
      )}

      {importRead.length > 0 && (
        <div className="flex flex-col gap-1.5 rounded-row border border-line/60 bg-inset px-3 py-2 text-footnote">
          <p className="text-caption text-ink-subtle">
            We read these from your quote or letter. Nothing is priced until you continue.
          </p>
          <div className="flex flex-wrap gap-1.5">
            {importRead.map(({ id, value }) => (
              <span
                key={id}
                className="inline-flex min-h-11 items-center gap-1 rounded-control border border-line bg-shell pl-3 pr-1 text-callout text-ink"
              >
                <span>
                  {sentenceLabel(id)}: {formatAnswer(id, value, answers)}
                </span>
                <button
                  type="button"
                  aria-label={`Remove ${sentenceLabel(id)}`}
                  className="inline-flex size-11 items-center justify-center rounded-full text-ink-muted [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  onClick={() => {
                    setImportRead((previous) => previous.filter((item) => item.id !== id));
                    patchAnswers({ [id]: undefined });
                  }}
                >
                  <X aria-hidden className="size-4" weight="bold" />
                </button>
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        {phase === "form" && steps.length > 0 ? (
          <button
            type="button"
            aria-expanded={sentenceOpen}
            onClick={() => {
              setSentenceOpen((open) => !open);
              setSentenceError("");
            }}
            className="inline-flex min-h-11 items-center rounded-control px-1 text-caption font-medium text-ink-muted underline-offset-4 transition-colors duration-short ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {sentenceOpen ? "Hide one-line fill" : "Tell us in one line"}
          </button>
        ) : (
          <span />
        )}
        {savedAt && !submitted && !declined && (
          <span className="flex items-center gap-1 text-caption text-ink-subtle">
            Saved on this device
            <button
              type="button"
              aria-label="Clear saved draft"
              className="min-h-11 rounded-control px-2 text-caption font-medium text-ink-muted underline-offset-4 [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              onClick={startFresh}
            >
              Clear
            </button>
          </span>
        )}
      </div>

      {sentenceOpen && phase === "form" && (
        <div className="flex flex-col gap-2 rounded-row border border-line/60 bg-inset p-3">
          <label htmlFor={`${baseId}-sentence`} className="text-footnote text-ink">
            Tell us in one line
          </label>
          <div className="flex flex-wrap gap-2">
            <input
              id={`${baseId}-sentence`}
              type="text"
              autoComplete="off"
              value={sentenceText}
              placeholder="2 adults, children 5 and 8, cover R350 000"
              onChange={(event) => setSentenceText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  event.stopPropagation();
                  applySentence();
                }
              }}
              aria-describedby={sentenceError ? `${baseId}-sentence-error` : undefined}
              className="min-h-11 min-w-0 flex-1 basis-48 rounded-input border border-line bg-shell px-3 text-field text-ink outline-none placeholder:text-ink-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            />
            <Button
              onClick={applySentence}
              className="min-h-11 rounded-full px-3 text-callout font-semibold"
            >
              Read it
            </Button>
          </div>
          {sentenceError && (
            <p id={`${baseId}-sentence-error`} role="alert" className="text-footnote text-warn">
              {sentenceError}
            </p>
          )}
        </div>
      )}

      <AnimatePresence mode="popLayout" custom={direction} initial={false}>
        {phase === "form" && currentId ? (
          <motion.div
            key={`step:${currentId}`}
            custom={direction}
            variants={reduce ? undefined : stepVariants}
            initial={reduce ? { opacity: 0 } : "enter"}
            animate={reduce ? { opacity: 1 } : "center"}
            exit={reduce ? { opacity: 0 } : "exit"}
            transition={stepTransition}
            className="flex flex-col gap-4"
            onKeyDown={onKeyDown}
          >
            <div className="flex items-start gap-1">
              <h3
                ref={headingRef}
                tabIndex={-1}
                className="scroll-mt-24 text-balance text-title-3 font-semibold tracking-normal text-ink outline-none"
              >
                {FIELDS[currentId].question}
              </h3>
              <FieldHint label={FIELDS[currentId].question} text={FIELDS[currentId].helper} />
            </div>

            <div className="mt-3.5 flex flex-col gap-2">
              {currentValue !== undefined &&
                stated?.[currentId] === undefined &&
                seedFromProfile(profile, safeFields)[currentId] === currentValue && (
                  <p className="text-callout text-ink-muted">Saved in your details</p>
                )}
              {currentId === "dateOfBirth" && ageMode ? (
                <div className="flex flex-col gap-2">
                  <label htmlFor={`${baseId}-age`} className="text-callout text-ink">
                    Your age
                  </label>
                  <div className="flex items-start gap-2">
                    <input
                      id={`${baseId}-age`}
                      type="text"
                      inputMode="numeric"
                      enterKeyHint="next"
                      autoComplete="off"
                      value={typeof answers.ageYears === "number" ? String(answers.ageYears) : ""}
                      placeholder="e.g. 34"
                      onChange={(event) => {
                        const digits = event.target.value.replace(/[^\d]/g, "").slice(0, 3);
                        setAgeMicNote("");
                        setAnswer("ageYears", digits === "" ? undefined : Number(digits));
                      }}
                      aria-invalid={
                        Boolean(showError) ||
                        (typeof answers.ageYears === "number" &&
                          validateStep("dateOfBirth", undefined, answers) !== null) ||
                        undefined
                      }
                      aria-describedby={showError ? errorId : undefined}
                      className="min-h-12 min-w-0 flex-1 rounded-input border border-line bg-inset px-3 text-field tabular-nums text-ink outline-none placeholder:text-ink-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    />
                    <IntakeMic
                      label="Speak your age"
                      onHeard={(transcript) => {
                        const parsed = spokenNumberToValue(transcript);
                        if (
                          parsed === null ||
                          !Number.isInteger(parsed) ||
                          parsed < 1 ||
                          parsed > 120
                        ) {
                          setAgeMicNote(
                            `Could not read an age from "${transcript}". Type it instead.`,
                          );
                          return;
                        }
                        setAgeMicNote("");
                        setAnswer("ageYears", parsed);
                      }}
                    />
                  </div>
                  {ageMicNote && (
                    <p role="status" className="text-footnote text-ink-muted">
                      {ageMicNote}
                    </p>
                  )}
                  <p className="text-footnote text-ink-muted">
                    {typeof answers.ageYears === "number"
                      ? `Priced at age ${answers.ageYears}. A birthday this year can change the premium.`
                      : "Age is priced on your next birthday. A birthday this year can change the premium."}
                  </p>
                  <button
                    type="button"
                    className="min-h-11 self-start rounded-control px-1 text-caption font-medium text-ink-muted underline-offset-4 [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    onClick={() => {
                      setPreferAge(false);
                      patchAnswers({ ageYears: undefined });
                    }}
                  >
                    Enter date of birth instead
                  </button>
                </div>
              ) : (
                <>
                  <IntakeField
                    key={currentId}
                    question={productQuestion}
                    id={currentId}
                    value={currentValue}
                    answers={answers}
                    onChange={(value) => setAnswer(currentId, value)}
                    describedBy={showError ? errorId : undefined}
                    invalid={Boolean(showError)}
                  />
                  {currentId === "dateOfBirth" && (
                    <button
                      type="button"
                      className="min-h-11 self-start rounded-control px-1 text-caption font-medium text-ink-muted underline-offset-4 [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                      onClick={() => {
                        setPreferAge(true);
                        patchAnswers({ dateOfBirth: undefined });
                      }}
                    >
                      I&apos;d rather enter my age
                    </button>
                  )}
                </>
              )}

              {householdChips && (
                <div
                  role="group"
                  aria-label="Household shortcuts"
                  className="flex flex-wrap items-center gap-1.5 pt-1"
                >
                  <span className="text-caption text-ink-subtle">Shortcuts</span>
                  {(
                    [
                      ["Just me", 1, 0],
                      ["Me + partner", 2, 0],
                      ["Family of 4", 2, 2],
                    ] as const
                  ).map(([label, adults, children]) => (
                    <button
                      key={label}
                      type="button"
                      aria-pressed={answers.adults === adults && answers.children === children}
                      onClick={() => applyHousehold(adults, children)}
                      className="min-h-11 rounded-control border border-line px-3 text-callout font-medium text-ink transition-colors duration-micro ease-ui aria-pressed:border-verify aria-pressed:bg-verify-soft aria-pressed:text-verify focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}

              {currentId === "monthlyIncome" &&
                typeof profile?.monthlyIncomeZar === "number" &&
                profile.monthlyIncomeZar > 0 &&
                answers.monthlyIncome === undefined && (
                  <button
                    type="button"
                    className="min-h-11 self-start rounded-control border border-line px-3 text-callout font-medium text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    onClick={() => setAnswer("monthlyIncome", profile!.monthlyIncomeZar)}
                  >
                    Use saved income {formatZar(profile.monthlyIncomeZar)}
                  </button>
                )}
              {currentId === "monthlyIncome" &&
                typeof answers.monthlyIncome === "number" &&
                answers.monthlyIncome > 0 && (
                  <p className="text-footnote text-ink-muted">
                    Budget ceiling: 30% of income ={" "}
                    <span className="tabular-nums">
                      {formatZar(suggestedMonthlyBudgetZar(answers.monthlyIncome))}
                    </span>{" "}
                    a month. A ceiling, never a premium.
                  </p>
                )}
              {currentEmpty &&
                FIELDS[currentId].control === "money" &&
                FIELDS[currentId].required && (
                  <p className="text-caption text-ink-muted">
                    Not sure? Enter a round estimate or use a shortcut; you can change it before
                    prices show.
                  </p>
                )}
              {currentEmpty &&
                FIELDS[currentId].control === "money" &&
                !FIELDS[currentId].required && (
                  <p className="text-caption text-ink-muted">
                    Don&apos;t know? Skip for now; we will compare without it.
                  </p>
                )}

              {INTAKE_IMPORT_FIELDS.includes(currentId) && (
                <div className="flex flex-col gap-2 pt-1">
                  <button
                    type="button"
                    aria-expanded={importOpen}
                    className="inline-flex min-h-11 items-center self-start rounded-control px-1 text-caption font-medium text-ink-muted underline-offset-4 transition-colors duration-short ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    onClick={() => {
                      setImportOpen((open) => !open);
                      setImportError("");
                    }}
                  >
                    {importOpen ? "Hide quote or letter import" : "Use a quote, letter or policy"}
                  </button>
                  {importOpen && (
                    <div className="flex flex-col gap-2 rounded-row border border-line/60 bg-inset p-3">
                      <p className="text-caption text-ink-muted">
                        Paste the figures or choose a photo or document. It is read on this device
                        and never sent.
                      </p>
                      <label htmlFor={`${baseId}-import-text`} className="text-footnote text-ink">
                        Paste a quote, letter or policy
                      </label>
                      <textarea
                        id={`${baseId}-import-text`}
                        value={importText}
                        rows={3}
                        onChange={(event) => setImportText(event.target.value)}
                        placeholder="e.g. Sum insured R350 000. Monthly repayment R2 400."
                        className="min-h-20 w-full resize-y rounded-input border border-line bg-shell px-3 py-2 text-callout text-ink outline-none placeholder:text-ink-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                      />
                      <div className="flex flex-wrap gap-2">
                        <Button
                          onClick={() => readImport(importText)}
                          disabled={importBusy}
                          className="min-h-11 rounded-full px-3 text-callout font-semibold"
                        >
                          Check these details
                        </Button>
                        <label className="inline-flex min-h-11 cursor-pointer items-center rounded-control border border-line bg-shell px-3 text-callout font-medium text-ink focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent">
                          Choose a file
                          <input
                            type="file"
                            accept=".pdf,.txt,.csv,.png,.jpg,.jpeg,.webp,image/*"
                            className="sr-only"
                            disabled={importBusy}
                            onChange={(event) => {
                              void importFile(event.target.files?.[0]);
                              event.currentTarget.value = "";
                            }}
                          />
                        </label>
                        <label className="inline-flex min-h-11 cursor-pointer items-center rounded-control border border-line bg-shell px-3 text-callout font-medium text-ink focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent">
                          Take a photo
                          <input
                            type="file"
                            accept="image/*"
                            capture="environment"
                            className="sr-only"
                            disabled={importBusy}
                            onChange={(event) => {
                              void importFile(event.target.files?.[0]);
                              event.currentTarget.value = "";
                            }}
                          />
                        </label>
                      </div>
                      {importBusy && (
                        <p role="status" className="text-footnote text-ink-muted">
                          Reading on this device...
                        </p>
                      )}
                      {importNote && !importBusy && (
                        <p role="status" className="text-footnote text-ink-muted">
                          {importNote}
                        </p>
                      )}
                      {importError && (
                        <p role="alert" className="text-footnote text-warn">
                          {importError}
                        </p>
                      )}
                      {importMatches.length > 0 && (
                        <div className="flex flex-col gap-2 border-t border-line/70 pt-2">
                          <p className="text-caption font-medium text-ink-muted">
                            Check these details against your quote
                          </p>
                          {importMatches.map((match, index) => (
                            <div
                              key={match.field}
                              className="flex flex-col gap-1 rounded-row border border-line/60 bg-shell p-2"
                            >
                              <span className="text-callout font-medium text-ink">
                                {FIELDS[match.field].label}
                              </span>
                              <span className="text-caption text-ink-subtle">
                                Found under &ldquo;{match.label}&rdquo;
                                {match.field === "loanTerm" ? " in months" : ""}
                              </span>
                              <div className="flex flex-wrap items-center gap-2">
                                <input
                                  type="text"
                                  inputMode={match.field === "loanTerm" ? "numeric" : "decimal"}
                                  aria-label={`Confirm ${FIELDS[match.field].label} from quote`}
                                  value={match.draft}
                                  onChange={(event) =>
                                    setImportMatches((previous) =>
                                      previous.map((item, itemIndex) =>
                                        itemIndex === index
                                          ? { ...item, draft: event.target.value }
                                          : item,
                                      ),
                                    )
                                  }
                                  onKeyDown={(event) => {
                                    if (event.key === "Enter") {
                                      event.preventDefault();
                                      event.stopPropagation();
                                      confirmImportRow(index);
                                    }
                                  }}
                                  className="min-h-11 min-w-0 flex-1 rounded-input border border-line bg-surface px-3 text-callout tabular-nums text-ink outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                                />
                                <Button
                                  onClick={() => confirmImportRow(index)}
                                  className="min-h-11 rounded-full px-3 text-callout font-semibold"
                                >
                                  Use {FIELDS[match.field].label}
                                </Button>
                                <button
                                  type="button"
                                  aria-label={`Dismiss ${FIELDS[match.field].label} from quote`}
                                  className="min-h-11 rounded-control px-2 text-caption font-medium text-ink-muted [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                                  onClick={() => {
                                    setImportMatches((previous) =>
                                      previous.filter((_, itemIndex) => itemIndex !== index),
                                    );
                                  }}
                                >
                                  Dismiss
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <AnimatePresence initial={false}>
              {showError && error && (
                <motion.p
                  id={errorId}
                  aria-live="polite"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: duration.micro, ease: ease.out }}
                  className="mt-2.5 flex items-start gap-1.5 text-footnote text-warn"
                >
                  <WarningCircle aria-hidden className="mt-0.5 size-4 shrink-0" weight="fill" />
                  <span>{error.message}</span>
                </motion.p>
              )}
            </AnimatePresence>

            <div className={picking && !currentValue ? "hidden" : "flex items-center gap-2"}>
              {stepIndex > 0 && (
                <Button
                  variant="ghost"
                  className="px-2 sm:px-4"
                  onClick={back}
                  disabled={declined || submitted}
                  icon={<ArrowLeft aria-hidden className="size-4" weight="bold" />}
                >
                  Back
                </Button>
              )}
              <Button
                fullWidth
                variant={canSkip ? "ghost" : "primary"}
                onClick={advance}
                disabled={declined || submitted}
                className="flex-1 rounded-full px-3 font-semibold"
                icon={<ArrowRight aria-hidden className="size-4" weight="bold" />}
              >
                {canSkip ? "Skip for now" : stepIndex === stepCount - 1 ? "Review" : "Continue"}
              </Button>
            </div>
          </motion.div>
        ) : phase === "form" && steps.length === 0 ? (
          <motion.div
            key="nothing-to-add"
            custom={direction}
            variants={reduce ? undefined : stepVariants}
            initial={reduce ? { opacity: 0 } : "enter"}
            animate={reduce ? { opacity: 1 } : "center"}
            exit={reduce ? { opacity: 0 } : "exit"}
            transition={stepTransition}
            className="flex flex-col gap-4"
          >
            <h3 className="text-title-3 font-semibold text-ink">No extra details needed</h3>
            <div className="flex items-center gap-2 pt-1">
              <Button
                fullWidth
                onClick={() => {
                  setDirection(1);
                  setPhase("review");
                }}
                className="flex-1 rounded-full px-3 font-semibold"
                icon={<ArrowRight aria-hidden className="size-4" weight="bold" />}
              >
                Review
              </Button>
            </div>
          </motion.div>
        ) : phase === "review" && editAll ? (
          <motion.div
            key="edit-all-phase"
            custom={direction}
            variants={reduce ? undefined : stepVariants}
            initial={reduce ? { opacity: 0 } : "enter"}
            animate={reduce ? { opacity: 1 } : "center"}
            exit={reduce ? { opacity: 0 } : "exit"}
            transition={stepTransition}
            className="flex flex-col gap-4"
          >
            <div>
              <h3
                ref={headingRef}
                tabIndex={-1}
                className="scroll-mt-24 text-balance text-title-3 font-semibold tracking-normal text-ink outline-none"
              >
                Edit all details
              </h3>
              <p className="mt-1 text-footnote text-ink-subtle">
                Same answers, all on one screen. Your draft updates as you type.
              </p>
            </div>
            <div className="flex flex-col gap-4">
              {steps.map((id) => {
                const fieldError = checkField(id, answers[id]);
                return (
                  <div key={id} className="flex flex-col gap-1.5">
                    <span className="text-caption font-medium text-ink-muted">
                      {FIELDS[id].label}
                    </span>
                    {id === "dateOfBirth" && (ageOnly || preferAge) ? (
                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor={`${baseId}-edit-age`}
                          className="text-caption text-ink-muted"
                        >
                          Your age
                        </label>
                        <input
                          id={`${baseId}-edit-age`}
                          type="text"
                          inputMode="numeric"
                          value={
                            typeof answers.ageYears === "number" ? String(answers.ageYears) : ""
                          }
                          onChange={(event) => {
                            const digits = event.target.value.replace(/[^\d]/g, "").slice(0, 3);
                            setAnswer("ageYears", digits === "" ? undefined : Number(digits));
                          }}
                          className="min-h-11 rounded-input border border-line bg-inset px-3 text-field tabular-nums text-ink outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                        />
                        <button
                          type="button"
                          className="min-h-11 self-start text-caption font-medium text-ink-muted underline-offset-4 [@media(hover:hover)_and_(pointer:fine)]:hover:underline"
                          onClick={() => {
                            setPreferAge(false);
                            patchAnswers({ ageYears: undefined });
                          }}
                        >
                          Enter date of birth instead
                        </button>
                      </div>
                    ) : (
                      <>
                        <IntakeField
                          id={id}
                          question={productQuestion}
                          value={answers[id]}
                          answers={answers}
                          onChange={(value) => setAnswer(id, value)}
                          describedBy={fieldError ? `${baseId}-edit-${id}-error` : undefined}
                          invalid={Boolean(fieldError)}
                        />
                        {id === "dateOfBirth" && (
                          <button
                            type="button"
                            className="min-h-11 self-start text-caption font-medium text-ink-muted underline-offset-4 [@media(hover:hover)_and_(pointer:fine)]:hover:underline"
                            onClick={() => {
                              setPreferAge(true);
                              patchAnswers({ dateOfBirth: undefined });
                            }}
                          >
                            I&apos;d rather enter my age
                          </button>
                        )}
                      </>
                    )}
                    {fieldError && (
                      <p id={`${baseId}-edit-${id}-error`} className="text-footnote text-warn">
                        {fieldError.message}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="flex items-center gap-2 pt-1">
              <Button
                variant="ghost"
                className="px-2 sm:px-4"
                onClick={() => setEditAll(false)}
                icon={<ArrowLeft aria-hidden className="size-4" weight="bold" />}
              >
                Done editing
              </Button>
              <Button
                fullWidth
                onClick={() => {
                  setAttempted(true);
                  if (allValid) setEditAll(false);
                }}
                disabled={!allValid}
                className="flex-1 rounded-full px-3 font-semibold"
                icon={<ArrowRight aria-hidden className="size-4" weight="bold" />}
              >
                Review
              </Button>
            </div>
          </motion.div>
        ) : phase === "review" ? (
          <motion.div
            key="review-phase"
            custom={direction}
            variants={reduce ? undefined : stepVariants}
            initial={reduce ? { opacity: 0 } : "enter"}
            animate={reduce ? { opacity: 1 } : "center"}
            exit={reduce ? { opacity: 0 } : "exit"}
            transition={stepTransition}
            className="flex flex-col gap-4"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="text-caption text-ink-subtle">
                Review, {steps.length} {steps.length === 1 ? "detail" : "details"}
              </p>
              <button
                type="button"
                onClick={() => {
                  setEditAll(true);
                  setAttempted(false);
                }}
                className="inline-flex min-h-11 items-center rounded-control px-2 text-caption font-medium text-ink-muted underline-offset-4 transition-colors duration-short ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                Edit all details
              </button>
            </div>

            <div>
              <h3
                ref={headingRef}
                tabIndex={-1}
                className="scroll-mt-24 text-balance text-title-3 font-semibold tracking-normal text-ink outline-none"
              >
                Check your details
              </h3>
              <p className="mt-1 max-w-wide text-footnote text-ink-subtle">
                No account or phone number needed.
              </p>
            </div>

            <ul className="flex flex-col rounded-row border border-line/60 bg-inset px-3.5">
              {steps.map((id, index) => (
                <motion.li
                  key={id}
                  initial={reduce ? { opacity: 0 } : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: duration.short,
                    ease: ease.out,
                    delay: staggerDelay(index),
                  }}
                  className="flex items-start justify-between gap-3 border-b border-line py-2.5 last:border-0"
                >
                  <div className="min-w-0">
                    <p className="text-caption text-ink-subtle">{FIELDS[id].label}</p>
                    <p className="mt-0.5 break-words text-footnote font-medium text-ink">
                      {formatAnswer(id, answers[id], answers)}
                    </p>
                    {sourceLabel(id) && (
                      <p className="mt-0.5 text-caption text-ink-subtle">{sourceLabel(id)}</p>
                    )}
                  </div>
                  <motion.button
                    type="button"
                    onClick={() => editStep(index)}
                    disabled={declined || submitted}
                    whileTap={declined || submitted ? undefined : press}
                    transition={spring.snappy}
                    aria-label={`Edit ${FIELDS[id].label}`}
                    className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-control px-2.5 text-caption font-medium text-ink-muted transition-colors duration-short ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    <PencilSimple aria-hidden className="size-3.5" />
                    Edit
                  </motion.button>
                </motion.li>
              ))}
            </ul>

            {contextEntries.length > 0 && (
              <div>
                <p className="text-caption text-ink-subtle">Already given</p>
                <ul className="mt-1.5 flex flex-col rounded-row border border-line/60 bg-inset px-3.5">
                  {contextEntries.map((id, index) => (
                    <motion.li
                      key={id}
                      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: duration.short,
                        ease: ease.out,
                        delay: staggerDelay(index),
                      }}
                      className="flex items-start justify-between gap-3 border-b border-line py-2.5 last:border-0"
                    >
                      <div className="min-w-0">
                        <p className="text-caption text-ink-subtle">{FIELDS[id].label}</p>
                        <p className="mt-0.5 break-words text-footnote font-medium text-ink">
                          {formatAnswer(id, answers[id], answers)}
                        </p>
                        {sourceLabel(id) && (
                          <p className="mt-0.5 text-caption text-ink-subtle">{sourceLabel(id)}</p>
                        )}
                      </div>
                    </motion.li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex items-center gap-2 pt-1">
              <Button
                variant="ghost"
                className="px-2 sm:px-4"
                onClick={back}
                disabled={declined || submitted}
                icon={<ArrowLeft aria-hidden className="size-4" weight="bold" />}
              >
                Back
              </Button>
              <Button
                fullWidth
                onClick={submit}
                disabled={submitted || declined || !allValid}
                className="flex-1 rounded-full px-2 font-semibold"
              >
                <AnimatePresence initial={false} mode="popLayout">
                  <motion.span
                    key={submitted ? "sent" : "submit"}
                    initial={
                      reduce
                        ? { opacity: 0, filter: "blur(0px)" }
                        : { opacity: 0, y: 4, filter: "blur(2px)" }
                    }
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    exit={
                      reduce
                        ? { opacity: 0, filter: "blur(0px)" }
                        : { opacity: 0, y: -4, filter: "blur(2px)" }
                    }
                    transition={{ duration: duration.micro, ease: ease.out }}
                    className="inline-flex items-center gap-1.5"
                  >
                    {submitted ? (
                      <>
                        <Check aria-hidden className="size-4" weight="bold" />
                        Details sent
                      </>
                    ) : (
                      "Show prices"
                    )}
                  </motion.span>
                </AnimatePresence>
              </Button>
            </div>

            {submitted && (
              <p role="status" className="text-caption text-ink-muted">
                Sent.
              </p>
            )}
          </motion.div>
        ) : null}
      </AnimatePresence>

      {busyNotice && !submitted && !declined && (
        <p role="status" className="flex items-start gap-1.5 text-footnote text-ink-muted">
          <WarningCircle aria-hidden className="mt-0.5 size-4 shrink-0 text-catch" weight="fill" />
          <span>
            Nothing was sent: a comparison is still running. Wait for it to finish, then send these
            details. Your answers are kept here.
          </span>
        </p>
      )}

      {!submitted &&
        phase !== null &&
        (declined ? (
          <p role="status" className="text-footnote text-ink-muted">
            Skipped. Nothing was priced.
          </p>
        ) : (
          <motion.button
            type="button"
            onClick={decline}
            whileTap={press}
            transition={spring.snappy}
            className="-my-1 inline-flex min-h-11 items-center self-center rounded-control px-1 text-caption font-medium text-ink-muted underline-offset-4 transition-colors duration-short ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {picking ? "Skip this question" : <>I can&apos;t share these</>}
          </motion.button>
        ))}
    </motion.section>
  );
  if (!active) return controls;
  return (
    <div className="flex w-full max-w-[36rem] flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <BylineBrand />
        <button
          type="button"
          className="inline-flex min-h-11 items-center self-start rounded-control px-1 text-caption font-medium text-ink-muted underline-offset-4 transition-colors duration-short ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          aria-expanded={!typing}
          onClick={() => {
            setTyping(!typing);
            if (!typing) document.getElementById("intent")?.focus();
          }}
        >
          {typing ? "Resume details, " + title : "Type instead"}
        </button>
      </div>
      <div className="detail-resume" hidden={typing}>
        {controls}
      </div>
    </div>
  );
}
