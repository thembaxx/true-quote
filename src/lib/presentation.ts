import { localQuestion } from "./desk-language";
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
  | "explore"
  | "brief";
export interface Focus {
  kind: FocusKind;
  turn: string;
  product?: string;
  field?: string;
  ordinal?: number;
  panel?: "studio" | "costs" | "benefits" | "switching" | "risks" | "inputs";
  compare?: boolean;
  network?: boolean;
}
export function focusOf(message: UIMessage) {
  const value = (message.metadata as { focus?: Focus } | undefined)?.focus;
  return value &&
    typeof value.turn === "string" &&
    ["charge", "pair", "budget", "gp", "lowest", "change", "network", "brief", "explore"].includes(
      value.kind,
    )
    ? value
    : null;
}
/** Presentation requests only. A new input or an instruction to change cover goes to pricing. */
export function presentation(question: string, turn?: string, reply?: ReplyTarget): Focus | null {
  const q = localQuestion(question)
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
  if (reply?.fieldKey === "selected-offer") {
    // A whole-offer reference is not a charge reference. Only questions the
    // local renderer can answer for this offer should bypass the chat request.
    if (/^(?:what is the catch|what's the catch|explain the catch)$/.test(q)) {
      return { ...base, kind: "charge", field: "catch" };
    }
    if (
      /^(?:help me decide|why is this cheaper|why is this more expensive|explore differences)$/.test(
        q,
      )
    ) {
      return { ...base, kind: "explore" };
    }
    return null;
  }
  const panels = [
    [
      "studio",
      /^(?:explore scenarios|scenario studio|stress[ -]test my budget|compare scenarios|simulate claims|show my scenarios)$/,
    ],
    [
      "costs",
      /^(?:show cost breakdown|show (?:my |the )?payment calendar|break down (?:the |my )?costs?|stress[ -]test (?:my |the )?loan|show (?:the )?repayment schedule)$/,
    ],
    [
      "benefits",
      /^(?:compare benefit cover|compare benefits|what (?:do i lose|am i losing)|show (?:the )?coverage differences)$/,
    ],
    ["switching", /^(?:is switching worth it|when would i break even)$/],
    [
      "risks",
      /^(?:what could go wrong|where could this go wrong|what is the catch|what's the catch|find the hidden costs|what haven't i considered)$/,
    ],
    [
      "inputs",
      /^(?:show assumptions|what did you assume|which inputs did you use|show my inputs)$/,
    ],
  ] as const;
  for (const [panel, pattern] of panels)
    if (pattern.test(q)) return { ...base, kind: "explore", panel };
  const ordinal =
    /^(?:why is|explain|show me|compare) (?:the )?(first|second|third|fourth|fifth)(?: (?:one|offer|option|plan))?(?: (?:cheaper|more expensive|better))?$/.exec(
      q,
    );
  if (ordinal && !reply)
    return {
      ...base,
      kind: "explore",
      ordinal: ["first", "second", "third", "fourth", "fifth"].indexOf(ordinal[1]),
    };
  if (
    /^(?:help me decide|why is this cheaper|why is this more expensive|what would change (?:the ranking|this recommendation)|is switching worth it|challenge this recommendation|explore differences)$/.test(
      q,
    )
  )
    return { ...base, kind: "explore" };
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
  if (
    /^(?:my hospital|is my hospital (?:covered|included|in (?:the )?network)|can i use my hospital)$/.test(
      q,
    )
  )
    return { ...base, kind: "network" };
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
  if (
    /^(?:compare my last two answers|what changed|what has changed|what's changed|show changes)$/.test(
      q,
    )
  )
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
  return null;
}
