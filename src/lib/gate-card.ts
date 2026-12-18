import type { LanguageModelV4, LanguageModelV4StreamPart } from "@ai-sdk/provider";

import { isPickerField, type FieldId, type ToolName } from "@/lib/intake";

/**
 * Deterministic gate cards, emitted server-side for turns the gate has
 * already decided: missing required details (IntakeCard) and unpriceable
 * asks (UnavailableCard). Routing those turns through a model made their
 * refusal/intake emission a matter of model compliance — the same ask
 * could price, prose, or refuse across runs — and spent a model call to
 * produce a fixed form. The gate model below answers through the normal
 * streamText path with the exact spec text, so journaling, grounding, and
 * rendering see the same stream shape as a model-emitted card.
 *
 * Copy carries no digits: the verifier traces every figure in displayed
 * text to a tool result, and a refusal turn has none. Limits are worded
 * ("six adults and ten children") so the card stays verifiable.
 */
export type GateCard =
  | { kind: "intake"; title: string; fields: FieldId[]; submitLabel: string }
  | { kind: "unavailable"; title: string; reason: string; canStill: string; nextStep: string };

export function gateCardFor(input: {
  missing: readonly FieldId[];
  unpriceable: boolean;
  beyondRange: boolean;
  network: boolean;
  tools: readonly ToolName[];
  /** Category label when the plan 037 kill switch has paused this surface. */
  pausedLabel?: string;
  /** Category label when a rate card has passed its review date at runtime. */
  staleLabel?: string;
}): GateCard | null {
  // A paused category answers before anything else, including intake asks:
  // collecting details for a surface that cannot price wastes the person's
  // effort. Copy carries no digits, like every gate card.
  if (input.staleLabel) {
    return {
      kind: "unavailable",
      title: "Rate card out of date",
      reason: `${input.staleLabel} comparisons are paused because their dated rate card has passed its review date, so nothing is being priced from it until it is checked.`,
      canStill:
        "Other comparisons here still work, and any quote you already shortlisted stays in your saved records.",
      nextStep: "Try another comparison, or confirm the provider's current rates directly.",
    };
  }
  if (input.pausedLabel) {
    return {
      kind: "unavailable",
      title: "Temporarily unavailable",
      reason: `${input.pausedLabel} comparisons are paused while figures for them are checked, so nothing is being priced here right now.`,
      canStill:
        "Other comparisons here still work, and any quote you already shortlisted stays in your saved records.",
      nextStep: "Try another comparison, or come back later.",
    };
  }
  if (input.unpriceable) {
    if (input.beyondRange) {
      return {
        kind: "unavailable",
        title: "Household too large to price",
        reason:
          "These comparisons price at most six adults and ten children, so a larger household cannot be priced here.",
        canStill:
          "We can still price the household in smaller parts, for example one main member with some dependants at a time.",
        nextStep: "Try pricing one part of the household first.",
      };
    }
    if (input.network) {
      return {
        kind: "unavailable",
        title: "Hospital networks",
        reason:
          "Hospital and provider networks are not in the rate tables here, so I cannot say whether a hospital is covered.",
        canStill: "I can still compare plans by premium and cover levels from the tables.",
        nextStep: "Check the scheme's network list for your plan.",
      };
    }
    return {
      kind: "unavailable",
      title: "Not priced here",
      reason:
        "That question cannot be answered from the rate tables available here, and I will not invent a figure for it.",
      canStill:
        "I can still compare medical aid, insurance and credit options priced from those tables.",
      nextStep: "Ask for a comparison I can price from the tables.",
    };
  }
  if (input.missing.length === 0) return null;
  const medical = input.tools.some(
    (tool) =>
      tool === "searchMedicalPlans" || tool === "planMedicalYear" || tool === "planHousehold",
  );
  const creditTitles: Partial<Record<ToolName, string>> = {
    calculateCreditOptions: "Compare personal loans",
    calculateHomeLoanOptions: "Compare home loans",
    searchCreditCards: "Compare credit cards by limit",
    calculateCreditCardOptions: "Pay off a credit card balance",
  };
  const pickerTitles = {
    creditProduct: "Credit options",
    loanProduct: "Loan options",
    medicalPlanType: "Medical aid plans",
    insuranceProduct: "Insurance options",
  };
  const picker = input.missing.find(isPickerField);
  const single = input.tools.length === 1 ? input.tools[0] : undefined;
  return {
    kind: "intake",
    title: picker
      ? pickerTitles[picker]
      : medical
        ? "Medical aid for your household"
        : (single && creditTitles[single]) || "A few details to price this",
    fields: [...input.missing].slice(0, 8),
    submitLabel: "Compare options",
  };
}

/** The spec stream text for a gate card: two JSON-patch lines, root then element. */
export function gateCardSpecText(card: GateCard): string {
  const element =
    card.kind === "intake"
      ? {
          type: "IntakeCard",
          props: { title: card.title, fields: card.fields, submitLabel: card.submitLabel },
        }
      : {
          type: "UnavailableCard",
          props: {
            title: card.title,
            reason: card.reason,
            canStill: card.canStill,
            nextStep: card.nextStep,
          },
        };
  return [
    JSON.stringify({ op: "add", path: "/root", value: "gate" }),
    JSON.stringify({ op: "add", path: "/elements/gate", value: element }),
  ].join("\n");
}

const GATE_USAGE = {
  inputTokens: { total: 0, noCache: 0, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 0, text: 0, reasoning: 0 },
};

/**
 * A LanguageModel that only ever emits the gate card's spec text. It goes
 * through streamText like any model, so toolChoice handling, the UI stream
 * transform, journaling, and grounding observe the identical stream shape;
 * it simply cannot deviate, call a tool, or spend a provider call.
 */
export function createGateCardModel(card: GateCard): LanguageModelV4 {
  const text = gateCardSpecText(card);
  return {
    specificationVersion: "v4",
    provider: "true-quote-gate",
    modelId: "gate-card",
    supportedUrls: {},
    doGenerate: async () => ({
      content: [{ type: "text", text }],
      finishReason: { unified: "stop", raw: "stop" },
      usage: GATE_USAGE,
      warnings: [],
    }),
    doStream: async () => ({
      stream: new ReadableStream<LanguageModelV4StreamPart>({
        start(controller) {
          controller.enqueue({ type: "text-start", id: "gate-1" });
          controller.enqueue({ type: "text-delta", id: "gate-1", delta: text });
          controller.enqueue({ type: "text-end", id: "gate-1" });
          controller.enqueue({
            type: "finish",
            finishReason: { unified: "stop", raw: "stop" },
            usage: GATE_USAGE,
          });
          controller.close();
        },
      }),
    }),
  } as LanguageModelV4;
}
