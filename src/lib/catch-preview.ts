/**
 * The phone preview of a catch: whole sentences up to a budget, never a cut
 * inside a sentence. The first sentence always shows, however long, so the
 * lead is never a fragment; the rest waits behind "See all conditions".
 */
export const CATCH_PREVIEW_BUDGET = 160;

/** Sentence boundaries: a full stop, bang or question mark, then a space and a capital, digit or bracket. */
const SENTENCE_BREAK = /(?<=[.!?])\s+(?=[A-Z0-9(])/;

export function splitCatch(
  text: string,
  budget = CATCH_PREVIEW_BUDGET,
): {
  lead: string;
  rest: string;
} {
  const sentences = text.trim().split(SENTENCE_BREAK).filter(Boolean);
  if (sentences.length === 0) return { lead: "", rest: "" };
  let count = 1;
  let length = sentences[0].length;
  while (count < sentences.length && length + 1 + sentences[count].length <= budget) {
    length += 1 + sentences[count].length;
    count += 1;
  }
  return {
    lead: sentences.slice(0, count).join(" "),
    rest: sentences.slice(count).join(" "),
  };
}
