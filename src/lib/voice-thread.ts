import { localTurn } from "./quote-products";
import type { UIMessage } from "ai";
import type { LiveResult } from "./live-comparison";
import { liveConfig } from "./realtime";
import { readableText } from "./reply-text";
import { userFacingText } from "./intake";
import { formatZar, toCents, toZar } from "./engine/money";

export type CaptionSegment = { text: string; figure: boolean };
const FIGURE_RE =
  /(\bR\s?(?:\d{1,3}(?:[\s,\u00a0]\d{3})+|\d+)(?:[.,]\d{1,2})?|\d+(?:[.,]\d+)?%|\b\d+\s?(?:months?|mo|years?|yrs?)\b)/gi;

/** Splits live caption text into plain runs and spoken financial figures. */
export function captionSegments(text: string): CaptionSegment[] {
  if (!text) return [];
  const out: CaptionSegment[] = [];
  let cursor = 0;
  for (const match of text.matchAll(FIGURE_RE)) {
    const start = match.index ?? 0;
    if (start > cursor) out.push({ text: text.slice(cursor, start), figure: false });
    out.push({ text: match[0], figure: true });
    cursor = start + match[0].length;
  }
  if (cursor < text.length) out.push({ text: text.slice(cursor), figure: false });
  return out;
}

export type ComparisonDelta = {
  impact?: string;
  change: string;
  beforeMonthlyZar: number;
  afterMonthlyZar: number;
  diffMonthlyZar: number;
  diffLabel: string;
};

/** Factual delta between two consecutive same-kind engine comparisons. */
export function comparisonDelta(
  previous: Comparison | undefined,
  current: Comparison,
): ComparisonDelta | null {
  if (!previous || previous.input.kind !== current.input.kind) return null;
  const after = current.rows[0];
  const before = previous.rows.find((row) => row.productId === after?.productId);
  if (!before || !after) return null;
  const changes: string[] = [];
  const prev = previous.input;
  const next = current.input;
  if (prev.termMonths !== next.termMonths && prev.termMonths && next.termMonths) {
    changes.push(`${prev.termMonths} mo → ${next.termMonths} mo`);
  }
  if (prev.claims !== next.claims && prev.claims !== undefined && next.claims !== undefined) {
    changes.push(`${prev.claims} → ${next.claims} claims`);
  }
  if (prev.care !== next.care && (prev.care || next.care)) {
    const label = (c?: string) => (c ? c.replaceAll("_", " ") : "premium only");
    changes.push(`${label(prev.care)} → ${label(next.care)}`);
  }
  if (prev.principalZar !== next.principalZar && prev.principalZar && next.principalZar) {
    changes.push(`${formatZar(prev.principalZar)} → ${formatZar(next.principalZar)}`);
  }
  if (
    prev.monthlyPaymentZar !== next.monthlyPaymentZar &&
    prev.monthlyPaymentZar &&
    next.monthlyPaymentZar
  ) {
    changes.push(
      `${formatZar(prev.monthlyPaymentZar)} → ${formatZar(next.monthlyPaymentZar)} payment`,
    );
  }
  if (
    prev.desiredLimitZar !== next.desiredLimitZar &&
    prev.desiredLimitZar &&
    next.desiredLimitZar
  ) {
    changes.push(`${formatZar(prev.desiredLimitZar)} → ${formatZar(next.desiredLimitZar)} limit`);
  }
  const difference = (a: number, b: number) => toZar(toCents(a) - toCents(b));
  const diff = difference(after.monthlyZar, before.monthlyZar);
  const impact = (amount: number, label: string) =>
    amount === 0
      ? undefined
      : formatZar(Math.abs(amount)) + (amount > 0 ? " more " : " less ") + label;
  let detail: string | undefined;
  if (after.repayableZar !== undefined && before.repayableZar !== undefined)
    detail = impact(difference(after.repayableZar, before.repayableZar), "repaid overall");
  if (after.split && before.split?.kind === after.split.kind)
    detail = impact(
      difference(after.split.personalZar, before.split.personalZar),
      after.split.kind === "care" ? "out of pocket" : "in excess for the year",
    );
  if (!changes.length && diff === 0 && !detail) return null;
  const diffLabel =
    diff === 0 ? "Same monthly amount" : `${diff > 0 ? "+" : "−"}${formatZar(Math.abs(diff))}/mo`;
  return {
    change: changes.join(" · "),
    impact: detail,
    beforeMonthlyZar: before.monthlyZar,
    afterMonthlyZar: after.monthlyZar,
    diffMonthlyZar: diff,
    diffLabel,
  };
}

export type Comparison = Extract<LiveResult, { rows: unknown }>;
type VoiceNote = { comparison?: Comparison; interrupted?: boolean };
export function voiceNote(message: UIMessage): VoiceNote | undefined {
  const meta = message.metadata as { voice?: VoiceNote } | undefined;
  return meta?.voice;
}
function textOf(message: UIMessage) {
  return message.parts
    .map((part) => (part.type === "text" ? part.text : ""))
    .join(" ")
    .trim();
}
const tools: Record<string, string> = {
  calculateCreditOptions: "credit",
  calculateHomeLoanOptions: "home-loan",
  calculateCreditCardOptions: "credit-card-payoff",
  searchCreditCards: "credit-card-limit",
  searchInsuranceQuotes: "insurance",
  searchMedicalPlans: "medical",
  planMedicalYear: "medical",
};
function latestInputs(messages: UIMessage[]) {
  const fields = liveConfig.tools[0].parameters.properties;
  for (const message of [...messages].reverse()) {
    if (message.role !== "assistant") continue;
    const saved = voiceNote(message)?.comparison;
    if (saved) return saved.input;
    for (const part of [...message.parts].reverse()) {
      if (
        !part.type.startsWith("tool-") ||
        !("state" in part) ||
        part.state !== "output-available" ||
        !("output" in part)
      )
        continue;
      const kind = tools[part.type.slice(5)];
      const inputs = (part.output as { inputs?: Record<string, unknown> } | undefined)?.inputs;
      if (!kind || !inputs) continue;
      const selected: Record<string, unknown> = { kind };
      for (const [key, value] of Object.entries(inputs)) {
        const field =
          key === "monthlyBudgetZar" || key === "maxMonthlyBudgetZar" ? "budgetZar" : key;
        if (field !== "kind" && Object.hasOwn(fields, field)) selected[field] = value;
      }
      return selected;
    }
  }
}
export function settledMessages(history: UIMessage[], halted?: ReadonlySet<string>) {
  return history.filter(
    (m, i) => !halted?.has(m.id) && !(m.role === "user" && halted?.has(history[i + 1]?.id)),
  );
}
export function voiceContext(history: UIMessage[], halted?: ReadonlySet<string>) {
  const messages = settledMessages(history, halted).filter((message) => !localTurn(message));
  const comparison = latestInputs(messages);
  const recent = messages.slice(-6).flatMap((m) => {
    const text = m.role === "user" ? userFacingText(textOf(m)) : readableText(textOf(m));
    return text ? [{ role: m.role, text: text.slice(0, 600) }] : [];
  });
  return comparison || recent.length ? { comparison, recent } : undefined;
}

export async function requestComparison(input: unknown, signal: AbortSignal): Promise<LiveResult> {
  try {
    const response = await fetch("/api/realtime/compare", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
      signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
    });
    if (response.ok) return await response.json();
  } catch {
    // The caller checks its signal before publishing a result.
  }
  return { error: "Couldn’t check these rates. Please try again." };
}

// Keep chart data and snapshots out of the text model's request.
export function forTextChat(message: UIMessage): UIMessage {
  const note = voiceNote(message);
  if (!note) return message;
  const comparison = note.comparison;
  const context = comparison ? "\nComparison inputs " + JSON.stringify(comparison.input) : "";
  return {
    id: message.id,
    role: message.role,
    parts: [
      {
        type: "text",
        text: textOf(message) + (note.interrupted ? " (interrupted)" : "") + context,
      },
    ],
  };
}

type Entry = {
  id: string;
  role: "user" | "assistant";
  text: string;
  comparison?: Comparison;
  interrupted?: boolean;
};
function adjustmentLabel(result: Comparison) {
  const { care, claims } = result.input;
  return (
    "Compare " +
    result.title +
    (result.input.kind === "credit-card-payoff"
      ? " with R" + result.input.monthlyPaymentZar + " monthly payments"
      : care
        ? " · " + care.replaceAll("_", " ")
        : claims !== undefined
          ? " · " + claims + " claims"
          : "") +
    "."
  );
}
// Input captions are cumulative, output captions are deltas. Late updates edit
// the matching item in place even after a newer item has begun.
export class VoiceThread {
  private entries: Entry[] = [];
  private captions = new Map<string, Entry>();
  private boundary = false;
  private get current() {
    return this.entries.at(-1);
  }
  input(id: string, text: string) {
    const key = "user:" + id;
    const existing = this.captions.get(key);
    if (existing) {
      existing.text = text;
      return;
    }
    const entry: Entry = { id: crypto.randomUUID(), role: "user", text };
    const last = this.current;
    if (
      !this.boundary &&
      last?.role === "assistant" &&
      last.comparison &&
      !last.text &&
      this.entries.at(-2)?.role !== "user"
    )
      this.entries.splice(-1, 0, entry);
    else this.entries.push(entry);
    this.captions.set(key, entry);
    this.boundary = false;
  }
  private assistant() {
    const last = this.current;
    if (!this.boundary && last?.role === "assistant") return last;
    this.boundary = false;
    const entry: Entry = { id: crypto.randomUUID(), role: "assistant", text: "" };
    this.entries.push(entry);
    return entry;
  }
  output(id: string, delta: string) {
    const key = "assistant:" + id;
    const entry = this.captions.get(key) ?? this.assistant();
    entry.text += delta;
    this.captions.set(key, entry);
  }
  finish(interrupted = false) {
    const last = this.current;
    if (interrupted && last?.role === "assistant") last.interrupted = true;
    this.boundary = true;
  }
  record(result: LiveResult, touch = false) {
    if ("error" in result) return;
    if (touch)
      this.entries.push({ id: crypto.randomUUID(), role: "user", text: adjustmentLabel(result) });
    if (this.current?.comparison) this.boundary = true;
    this.assistant().comparison = result;
  }
  messages(): UIMessage[] {
    return this.entries.flatMap(({ id, role, text, comparison, interrupted }) => {
      if (!text.trim() && !comparison) return [];
      return [
        {
          id,
          role,
          metadata: { voice: { comparison, interrupted } },
          parts: [{ type: "text" as const, text: text.trim() || comparison?.title || "" }],
        },
      ];
    });
  }
}
