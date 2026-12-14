/**
 * The bridge between a generated follow-up control and the chat composer.
 *
 * A RefineButton (or the refineQuery / runScenario catalog actions) carries
 * no figures, only an intent. Pressing it dispatches this event; the desk
 * listens and sends the text as the person's next message, through the same
 * intake guard and tool routing as anything typed. One channel, so a bound
 * catalog action and an unbound button fallback behave identically.
 */
export const REFINE_QUERY_EVENT = "truequote:refine-query";

export interface RefineQueryDetail {
  promptText: string;
}

export function dispatchRefineQuery(promptText: string): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<RefineQueryDetail>(REFINE_QUERY_EVENT, {
      detail: { promptText },
    }),
  );
}

/**
 * The fill only sibling: an example chip puts a full worked prompt into the
 * composer for the person to edit and send, instead of submitting a vague
 * one on their behalf or leaving them to guess what a good prompt contains.
 */
export const FILL_INTENT_EVENT = "truequote:fill-intent";

export interface FillIntentDetail {
  append?: boolean;
  promptText: string;
}

export function dispatchFillIntent(promptText: string, append = false): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<FillIntentDetail>(FILL_INTENT_EVENT, {
      detail: { promptText, append },
    }),
  );
}

const SCENARIO_LABEL: Record<string, string> = {
  gp_visit: "a GP visit",
  specialist: "a specialist visit",
  day_surgery: "day surgery",
  hospital_admission: "a hospital admission",
  chronic_medication: "a month of chronic medication",
};

/** The follow-up sentence a runScenario action sends, naming the plan it was bound to. */
export function scenarioPrompt(planName: string, scenario: string): string {
  const label = SCENARIO_LABEL[scenario] ?? scenario;
  return `What would ${label} cost out of pocket on ${planName}?`;
}

export const REPLY_EVENT = "truequote:reply";
export interface ReplyTarget {
  turn?: string;
  productId?: string;
  fieldKey?: string;
  provider: string;
  name: string;
  field: string;
  value?: string;
}

export function replyToOffer(
  offer: Pick<ReplyTarget, "provider" | "name" | "productId">,
  field = "the catch",
  value?: string,
  turn?: string | null,
  fieldKey?: string,
) {
  const { provider, name } = offer;
  window.dispatchEvent(
    new CustomEvent<ReplyTarget>(REPLY_EVENT, {
      detail: {
        provider,
        name,
        field,
        value,
        ...(turn && offer.productId ? { turn, productId: offer.productId, fieldKey } : {}),
      },
    }),
  );
}
