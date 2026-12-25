import { stripReplyBlocks } from "@/lib/reply-blocks";

const PATCH_LINE = /^\s*\{\s*"op"/;
const FENCE_LINE = /^\s*```/;
const FRAGMENT_LINE = /^\s*\{\s*"/;

function stripJsonlPatches(text: string): string {
  const lines = text.split("\n").filter((line) => !PATCH_LINE.test(line));
  const last = lines[lines.length - 1];
  if (last !== undefined && FRAGMENT_LINE.test(last) && !last.trim().endsWith("}")) {
    lines.pop();
  }
  return lines.join("\n");
}

const DIRECTIVE_FENCE = /^ {0,3}(`{3,}|~{3,})\s*(quotedesk|qblock)\s*$/i;

/**
 * Keeps interleaved `quotedesk` / `qblock` directive fences intact for the
 * native reply renderer while stripping JSONL patches and truncated fragments
 * outside those fences.
 */
export function replyTextWithBlocks(text: string): string {
  const input = text.split("\n");
  const out: string[] = [];
  let openMark: string | null = null;
  for (const line of input) {
    if (openMark) {
      out.push(line);
      const close = /^ {0,3}(`{3,}|~{3,})\s*$/.exec(line);
      if (close && close[1]!.startsWith(openMark)) openMark = null;
      continue;
    }
    const open = DIRECTIVE_FENCE.exec(line);
    if (open) {
      openMark = open[1]!;
      out.push(line);
      continue;
    }
    if (PATCH_LINE.test(line)) continue;
    out.push(line);
  }
  if (!openMark) {
    const last = out[out.length - 1];
    if (last !== undefined && FRAGMENT_LINE.test(last) && !last.trim().endsWith("}")) {
      out.pop();
    }
  }
  return out
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * The UI arrives as JSONL patches, which the stream transform lifts out of the prose. A run
 * that is cut off mid-patch leaves half a line behind, and those characters are never meant
 * to be read, so the reader is shown the sentences only.
 */
export function readableText(text: string): string {
  const withoutDirectives = stripReplyBlocks(stripJsonlPatches(text));
  const lines = withoutDirectives.split("\n").filter((line) => !FENCE_LINE.test(line));

  return lines
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Whether a built spec asks for details instead of showing priced cards.
 * Shared with the desk page: a turn waiting on this card keeps the run-level
 * error card (and the halted note) off screen, because the form is already
 * the next step and a retry would resend without its answers. Lives here,
 * not in AssistantReply, so the desk page can ask without statically
 * importing the whole reply/card registry into the entry bundle.
 */
export function specHasIntake(
  spec: { elements: Record<string, { type: string }> } | null | undefined,
): boolean {
  return Boolean(
    spec && Object.values(spec.elements).some((element) => element.type === "IntakeCard"),
  );
}
