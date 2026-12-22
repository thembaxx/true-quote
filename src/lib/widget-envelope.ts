/**
 * Widget stage — Pi Roam progressive live-widget lifecycle applied to QuoteDesk.
 *
 * Three distinct stages instead of a binary spinner/done flip:
 * - "streaming":  No tool results yet. Structural frames mount cleanly and
 *                 bar tracks hold at scaleX(0) so card geometry never jumps.
 * - "tool-ready": Typed engine tool outputs have landed while prose may still
 *                 stream. Because every bar width, share, and ratio comes from
 *                 verified tool rows (never prose), bars settle smoothly now.
 * - "final":      Turn is complete. Full interactive polish and secondary
 *                 affordances are unlocked.
 */

export type WidgetStage = "streaming" | "tool-ready" | "final";

/** Derive the widget stage from the streaming flag and tool output readiness. */
export function deriveWidgetStage(streaming: boolean, hasToolResults: boolean): WidgetStage {
  if (!streaming) return "final";
  return hasToolResults ? "tool-ready" : "streaming";
}

/** True once verified tool figures are ready and bars may animate to target. */
export function barsSettled(stage: WidgetStage): boolean {
  return stage === "tool-ready" || stage === "final";
}

/** True once the turn has finished streaming and full interactive polish is active. */
export function widgetInteractive(stage: WidgetStage): boolean {
  return stage === "final";
}
