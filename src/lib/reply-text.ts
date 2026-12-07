const PATCH_LINE = /^\s*\{\s*"op"/;
const FENCE_LINE = /^\s*```/;
const FRAGMENT_LINE = /^\s*\{\s*"/;

/**
 * The UI arrives as JSONL patches, which the stream transform lifts out of the prose. A run
 * that is cut off mid-patch leaves half a line behind, and those characters are never meant
 * to be read, so the reader is shown the sentences only.
 */
export function readableText(text: string): string {
  const lines = text.split("\n").filter((line) => !PATCH_LINE.test(line) && !FENCE_LINE.test(line));

  // A patch that was still being written has no closing brace, so it is dropped as a whole.
  const last = lines[lines.length - 1];
  if (last !== undefined && FRAGMENT_LINE.test(last) && !last.trim().endsWith("}")) {
    lines.pop();
  }

  return lines
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
