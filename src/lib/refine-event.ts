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
