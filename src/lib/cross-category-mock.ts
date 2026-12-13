import { formatZar } from "./engine/money";

/**
 * One priced household line, as far as the stated-objective mock needs it.
 * Every field is optional here so a part that lacks one simply leaves that
 * segment out of its line; nothing is filled in from another field.
 */
export interface CrossCategoryPart {
  category?: string;
  provider?: string;
  name?: string;
  monthlyZar?: number;
  annualZar?: number;
  finePrintCatch?: string;
}

export const CROSS_CATEGORY_UNLIKE_LINE =
  "These buy unlike things, so there is no overall rank. The household total is a floor to budget from, not a recommendation.";

/**
 * Juxtaposes priced parts beside the reader's own stated objective, in the
 * order the engine returned them. The objective is echoed trimmed and
 * otherwise verbatim, each part line copies only fields that part carries,
 * and the closing line says plainly that these buy unlike things. No new
 * figure is computed and nothing is reordered by value. An empty objective
 * yields null, so the mock shows nothing until the reader states one.
 */
export function juxtaposeParts(
  parts: readonly CrossCategoryPart[],
  objective: string,
): string[] | null {
  const stated = objective.trim();
  if (!stated) return null;

  const lines: string[] = [stated];
  for (const part of parts) {
    if (typeof part.monthlyZar !== "number" || !Number.isFinite(part.monthlyZar)) continue;

    const label = [part.provider, part.name].filter(Boolean).join(" ");
    const segments: string[] = [];
    if (part.category && label) segments.push(`${part.category}: ${label}`);
    else if (label) segments.push(label);
    else if (part.category) segments.push(part.category);
    segments.push(`${formatZar(part.monthlyZar)} a month`);
    if (typeof part.annualZar === "number" && Number.isFinite(part.annualZar)) {
      segments.push(`${formatZar(part.annualZar)} a year`);
    }
    if (part.finePrintCatch?.trim()) segments.push(part.finePrintCatch);
    lines.push(segments.join(" · "));
  }

  lines.push(CROSS_CATEGORY_UNLIKE_LINE);
  return lines;
}
