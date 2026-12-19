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
  | "side_by_side"
  | "general";

export type AnswerView = "pair" | "inline" | "deck" | "intake" | "prose" | "blocked";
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
export type AnswerPlanReason =
  | "explicit_gp_crossover"
  | "gp_eligible_default"
  | "blocked_turn"
  | "pending_turn"
  | "unverified_turn"
  | "flag_off"
  | "cross_turn"
  | "no_eligible_pair"
  | "single_offer"
  | "non_medical"
  | "network_question"
  | "budget_question"
  | "side_by_side"
  | "default";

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
  /** The resolved GP outcome kind, when a pair is being described. */
  gpOutcome?: GpOutcomeKind;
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

const GP_CROSSOVER =
  /\b(?:gp|general\s+practitioner|visits?)\b[\s\S]*\b(?:change|ranking|rank|cheaper|cost(?:s)?\s+less|switch|flip|order)\b/i;
// A network or coverage question, not any mention of a hospital: "compare
// hospital-only medical aid" is a product comparison and must keep the
// adaptive controls, while "is my hospital covered" is a coverage question.
const NETWORK = /\bnetwork\b|\bcovered\b/i;
const BUDGET = /\b(?:afford|budget|limit|monthly cost)\b/i;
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
    primary: "review_annual_inputs",
    reason,
  };
}

/**
 * Choose the view for one finished turn. Returns a plan only when the turn is
 * a checked medical comparison with a resolvable pair and the rollout flag is
 * on; every other path returns no plan and the reason that explains why, so
 * the caller can keep its existing view and the telemetry stays coarse.
 */
export function selectAnswerPlan(input: AnswerPlanInput): AnswerPlanResult {
  if (input.flagEnabled === false) return { plan: null, reason: "flag_off" };
  if (input.crossTurnReference) return { plan: null, reason: "cross_turn" };
  if (input.pending) return { plan: null, reason: "pending_turn" };
  if (input.halted) return { plan: null, reason: "blocked_turn" };
  if (input.blocked) return { plan: null, reason: "blocked_turn" };
  if (input.verified === false) return { plan: null, reason: "unverified_turn" };

  const question = input.question ?? "";
  // A direct network question outranks a budget mention and any ranking ask.
  if (NETWORK.test(question)) return { plan: null, reason: "network_question" };

  if (input.category !== "medical") return { plan: null, reason: "non_medical" };
  if (input.offerCount < 2) return { plan: null, reason: "single_offer" };
  if (input.pairResolvable === false) return { plan: null, reason: "no_eligible_pair" };

  if (GP_CROSSOVER.test(question))
    return { plan: gpPlan(input, "explicit_gp_crossover"), reason: "explicit_gp_crossover" };
  if (SIDE_BY_SIDE.test(question)) return { plan: null, reason: "side_by_side" };
  if (BUDGET.test(question)) return { plan: null, reason: "budget_question" };

  // The deterministic default for an eligible medical comparison: the inline GP
  // pair view answers it, so the old "Explore GP costs" suggestion is replaced.
  return { plan: gpPlan(input, "gp_eligible_default"), reason: "gp_eligible_default" };
}
