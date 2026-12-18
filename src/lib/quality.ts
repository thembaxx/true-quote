/** Local Performance entries only. The vocabulary excludes values, free text and identifiers. */
type EventName =
  | "editable"
  | "first-verified"
  | "restore-failed"
  | "save-failed"
  | "reconnecting"
  | "scan-accepted"
  | "scan-corrected"
  | "money-accepted"
  | "money-corrected"
  | "term-accepted"
  | "term-corrected"
  | "detail-accepted"
  | "detail-corrected"
  | "decision-option-changed"
  | "decision-budget-checked"
  | "decision-gp-changed"
  | "decision-term-changed";
export function signal(name: EventName) {
  try {
    const label = "quotedesk." + name;
    if (name === "editable" || name === "first-verified") {
      if (!performance.getEntriesByName(label).length) performance.measure(label, { start: 0 });
    } else {
      if (performance.getEntriesByName(label).length >= 100) performance.clearMarks(label);
      performance.mark(label);
    }
  } catch {
    /* Optional diagnostics must never interrupt the conversation. */
  }
}
