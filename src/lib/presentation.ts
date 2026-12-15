import type { UIMessage } from "ai";
import type { ReplyTarget } from "./refine-event";

export type FocusKind =
  | "charge"
  | "pair"
  | "budget"
  | "gp"
  | "lowest"
  | "change"
  | "network"
  | "brief";
export interface Focus {
  kind: FocusKind;
  turn: string;
  product?: string;
  field?: string;
  compare?: boolean;
  network?: boolean;
}
export function focusOf(message: UIMessage) {
  const value = (message.metadata as { focus?: Focus } | undefined)?.focus;
  return value &&
    typeof value.turn === "string" &&
    ["charge", "pair", "budget", "gp", "lowest", "change", "network", "brief"].includes(value.kind)
    ? value
    : null;
}
/** Presentation requests only. A new input or an instruction to change cover goes to pricing. */
export function presentation(question: string, turn?: string, reply?: ReplyTarget): Focus | null {
  const q = question
    .toLowerCase()
    .trim()
    .replace(/[?.!]+$/, "");
  const source = reply?.turn ?? turn;
  if (
    !source ||
    /\d|\b(?:instead|add|remove|switch|requote|recalculate|apply|increase|reduce|change my)\b/.test(
      q,
    )
  )
    return null;
  const base = { turn: source, product: reply?.productId };
  const mixed =
    /^(?:why (?:this|that) (?:fee|charge)|explain (?:this|that) (?:fee|charge)|why would i pay that)[?,.]* (?:and |also )?(?:is my hospital (?:covered|included|in (?:the )?network)|can i use my hospital)$/.test(
      q,
    );
  if (mixed)
    return { ...base, kind: "charge", network: true, field: reply?.fieldKey ?? reply?.field };
  if (
    reply?.productId &&
    /^(?:why|what does|what is|what's|how does|when|explain|compare|is this|do i|would i|tell me)/.test(
      q,
    ) &&
    !/\b(?:new quote|and|also)\b/.test(q)
  )
    return {
      ...base,
      kind: "charge",
      field: reply.fieldKey ?? reply.field,
      compare: q.startsWith("compare"),
    };
  if (reply) return null;
  if (
    /^(?:why (?:this|that) (?:fee|charge)|explain (?:this|that) (?:fee|charge)|why would i pay that)$/.test(
      q,
    )
  )
    return { ...base, kind: "charge" };
  if (
    /^(?:which (?:one |plan |option )?is (?:the )?cheapest|cheapest|show (?:me )?the cheapest)$/.test(
      q,
    )
  )
    return { ...base, kind: "lowest" };
  if (/^(?:summari[sz]e (?:this|these|the comparison)|summary|give me a summary)$/.test(q))
    return { ...base, kind: "brief" };
  if (/^(?:what changed|what has changed|what's changed|show changes)$/.test(q))
    return { ...base, kind: "change" };
  if (/^(?:can i afford (?:it|this|these)|check my budget|compare with what i pay)$/.test(q))
    return { ...base, kind: "budget" };
  if (/^(?:which of these two|side by side|compare (?:these two|the two|side by side))$/.test(q))
    return { ...base, kind: "pair" };
  if (
    /^(?:what if (?:we|i) (?:visit|see) (?:the |a )?gp more often|compare gp visits|what if (?:we|i) need more gp visits|can gp visits change (?:the ranking|which plan costs less)|what would change the ranking for gp visits)$/.test(
      q,
    )
  )
    return { ...base, kind: "gp" };
  if (
    /^(?:my hospital|is my hospital (?:covered|included|in (?:the )?network)|can i use my hospital)$/.test(
      q,
    )
  )
    return { ...base, kind: "network" };
  return null;
}
