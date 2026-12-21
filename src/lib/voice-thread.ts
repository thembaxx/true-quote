import type { UIMessage } from "ai";
import type { LiveResult } from "./live-comparison";
import { liveConfig } from "./realtime";
import { readableText } from "./reply-text";
import { userFacingText } from "./intake";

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
  const messages = settledMessages(history, halted);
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
