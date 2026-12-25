/**
 * The presentation decision for one finished turn: a pure, versioned selector
 * that turns the question, the permitted evidence references, the active
 * product selection and the view capabilities into one ordered view plan plus
 * a reason code. It decides layout, never price.
 *
 * No network, no storage, no model call. Hard gates run first and keep the
 * existing recovery path; explicit scope, named products and user-selected
 * comparisons win next; the active tool and evidence completeness come after;
 * a suggested follow-up is last. Anything it cannot justify returns no plan,
 * and the caller falls back to the existing checked view. A presentation
 * failure never revives rejected evidence.
 */
import type { GpOutcomeKind } from "@/lib/gp-comparison";

export const ANSWER_PLAN_VERSION = 1;

export type AnswerIntent =
  | "compare_gp_switch"
  | "hospital_network"
  | "budget_check"
  | "quote_checklist"
  | "side_by_side"
  | "general";

export const ANSWER_VIEWS = [
  "pair",
  "inline",
  "deck",
  "intake",
  "prose",
  "blocked",
  "checklist",
] as const;
export type AnswerView = (typeof ANSWER_VIEWS)[number];
export type AnswerScope = "premium_plus_gp" | "premium" | "annual_care" | "none";
export type AnswerAdjustment =
  | "gpVisitsPerYear"
  | "insuranceExcess"
  | "loanTerm"
  | "cardPayoff"
  | "none";
export type AnswerDetail = "first_switch" | "tie" | "identical" | "no_switch" | "at_count" | "none";
export type AnswerPrimary =
  | "review_annual_inputs"
  | "compare_all"
  | "shortlist"
  | "ask_about_catch"
  | "select_second"
  | "none";

/** Coarse reason codes, safe for pilot telemetry: no free text or amounts. */
export const ANSWER_PLAN_REASONS = [
  "explicit_gp_crossover",
  "blocked_turn",
  "pending_turn",
  "unverified_turn",
  "flag_off",
  "cross_turn",
  "no_eligible_pair",
  "single_offer",
  "non_medical",
  "network_question",
  "budget_question",
  "side_by_side",
  "checklist_question",
  "default",
] as const;
export type AnswerPlanReason = (typeof ANSWER_PLAN_REASONS)[number];

export interface AnswerPlan {
  version: typeof ANSWER_PLAN_VERSION;
  intent: AnswerIntent;
  view: AnswerView;
  scope: AnswerScope;
  subjects: ("selected" | "comparison")[];
  adjustment: AnswerAdjustment;
  detail: AnswerDetail;
  primary: AnswerPrimary;
  reason: AnswerPlanReason;
}

export interface AnswerPlanInput {
  /** The person's ask for this turn, used to detect explicit intent. */
  question: string | null;
  /** Category of the priced comparison, when one exists. */
  category: "medical" | "insurance" | "credit" | null;
  /** Number of priced, unblocked offers in this turn. */
  offerCount: number;
  /** Whether a comparable GP pair could be resolved for this turn. */
  pairResolvable?: boolean;
  /** The evaluated GP-first cohort; other known pairs stay on the standard view. */
  gpCohort?: "known_base_reversal" | "complete_known_base" | "incomplete_base";
  gpOutcome?: GpOutcomeKind;
  canReprice?: boolean;
  /** A budget was stated for this turn, so spend can be measured against it. */
  hasBudget?: boolean;
  /** The best row carries provider questions, so a checklist can be shown. */
  checklistReady?: boolean;
  /** Hard gates: each keeps the existing recovery path and returns no plan. */
  blocked?: boolean;
  pending?: boolean;
  halted?: boolean;
  verified?: boolean;
  /** The view-specific rollout flag; off restores the original reply. */
  flagEnabled?: boolean;
  /** The question references products from a different turn. */
  crossTurnReference?: boolean;
}

export interface AnswerPlanResult {
  plan: AnswerPlan | null;
  reason: AnswerPlanReason;
}

const GP_CROSSOVER = /\b(?:gp|general\s+practitioner)\b/i;
const CHANGE = /\b(?:change|ranking|rank|cheaper|cost(?:s)?\s+less|switch|flip|order|visits?)\b/i;
// A network or coverage question, not any mention of a hospital: "compare
// hospital-only medical aid" is a product comparison and must keep the
// adaptive controls, while "is my hospital covered" is a coverage question.
const NETWORK = /\bnetwork\b|\bcovered\b/i;
const BUDGET = /\b(?:afford|budget|limit|monthly cost)\b/i;
// Asking what still needs confirming before choosing, as opposed to asking
// for the comparison itself. The plan only fires when the best row actually
// carries provider questions (`checklistReady`).
const CHECKLIST =
  /\b(?:checklist|what (?:should|must|do i) (?:check|confirm)|before (?:i|we) choose|confirm before (?:i|we)|what to (?:check|confirm)|documents? (?:will|do|must|should|needed|required))\b/i;
const SIDE_BY_SIDE = /\b(?:side by side|trade-?offs?|compare these two)\b/i;

function detailFor(outcome: GpOutcomeKind | undefined): AnswerDetail {
  switch (outcome) {
    case "tie_then_reversal":
      return "first_switch";
    case "reversal_no_tie":
      return "first_switch";
    case "tie_then_separation":
      return "first_switch";
    case "identical":
      return "identical";
    case "no_switch":
      return "no_switch";
    case "missing":
      return "none";
    default:
      return "at_count";
  }
}

function gpPlan(input: AnswerPlanInput, reason: AnswerPlanReason): AnswerPlan {
  return {
    version: ANSWER_PLAN_VERSION,
    intent: "compare_gp_switch",
    view: "pair",
    scope: "premium_plus_gp",
    subjects: ["selected", "comparison"],
    adjustment: "gpVisitsPerYear",
    detail: detailFor(input.gpOutcome),
    // An editable scenario that can be repriced leads to the full-year review;
    // an unchanged one keeps the existing comparison action.
    primary: input.canReprice ? "review_annual_inputs" : "compare_all",
    reason,
  };
}

/**
 * Choose the view for one finished turn. Returns a plan for a checked turn
 * when the rollout flag is on: the GP pair view for a resolvable medical
 * pair, the budget view when a budget was stated, and the checklist view
 * when the best row carries provider questions. Every other path returns
 * no plan and the reason that explains why, so the caller can keep its
 * existing view and the telemetry stays coarse.
 */
export function selectAnswerPlan(input: AnswerPlanInput): AnswerPlanResult {
  if (input.flagEnabled !== true) return { plan: null, reason: "flag_off" };
  if (input.crossTurnReference) return { plan: null, reason: "cross_turn" };
  if (input.pending) return { plan: null, reason: "pending_turn" };
  if (input.halted) return { plan: null, reason: "blocked_turn" };
  if (input.blocked) return { plan: null, reason: "blocked_turn" };
  if (input.verified !== true) return { plan: null, reason: "unverified_turn" };

  const question = input.question ?? "";
  // A direct network question outranks a budget mention and any ranking ask.
  if (NETWORK.test(question)) return { plan: null, reason: "network_question" };
  const pairEligible =
    input.category === "medical" && input.offerCount >= 2 && input.pairResolvable === true;
  const gpComparison =
    GP_CROSSOVER.test(question) &&
    (CHANGE.test(question) || /\b(?:compare|comparison)\b/i.test(question));
  if (pairEligible && gpComparison) {
    if (input.gpCohort !== "known_base_reversal") return { plan: null, reason: "default" };
    return { plan: gpPlan(input, "explicit_gp_crossover"), reason: "explicit_gp_crossover" };
  }
  if (pairEligible && SIDE_BY_SIDE.test(question)) return { plan: null, reason: "side_by_side" };
  // A stated budget turns an affordability ask into a spend-against-budget
  // view for any category, even a single offer: the marker bar needs only
  // the priced figure and the person's own budget.
  if (BUDGET.test(question) && input.hasBudget === true && input.offerCount >= 1)
    return {
      plan: {
        version: ANSWER_PLAN_VERSION,
        intent: "budget_check",
        view: "inline",
        scope: "premium",
        subjects: ["selected"],
        adjustment: "none",
        detail: "none",
        primary: "none",
        reason: "budget_question",
      },
      reason: "budget_question",
    };
  // A "what must I confirm" ask becomes the provider-question checklist,
  // only when the best row actually carries questions to list.
  if (CHECKLIST.test(question) && input.checklistReady === true && input.offerCount >= 1)
    return {
      plan: {
        version: ANSWER_PLAN_VERSION,
        intent: "quote_checklist",
        view: "checklist",
        scope: "none",
        subjects: ["selected"],
        adjustment: "none",
        detail: "none",
        primary: "none",
        reason: "checklist_question",
      },
      reason: "checklist_question",
    };

  if (input.category !== "medical") return { plan: null, reason: "non_medical" };
  if (input.offerCount < 2) return { plan: null, reason: "single_offer" };
  if (input.pairResolvable !== true) return { plan: null, reason: "no_eligible_pair" };

  if (BUDGET.test(question)) return { plan: null, reason: "budget_question" };

  return { plan: null, reason: "default" };
}
