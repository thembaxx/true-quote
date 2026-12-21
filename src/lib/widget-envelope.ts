/**
 * Widget stage — Pi Roam "diffed live widgets" concept applied to TrueQuote.
 *
 * Bar widgets (CoverBars, LimitRangeBar, InstalmentBreakdown) animate from
 * 0% → their real target widths only after the streaming turn settles.
 * While streaming, they stay at zero so the card's geometry is stable.
 */

export type WidgetStage = "streaming" | "tool-ready" | "final";

/**
 * Derive the widget stage from the streaming flags the desk already tracks.
 * - streaming: true  → tokens still arriving; bars stay locked at 0%.
 * - streaming: false → turn is settled; bars animate to their real widths.
 */
export function deriveWidgetStage(streaming: boolean, _hasToolResults: boolean): WidgetStage {
  return streaming ? "streaming" : "final";
}

/** True when bar widgets should animate to their target widths. */
export function barsSettled(stage: WidgetStage): boolean {
  return stage === "final";
}
