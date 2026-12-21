import { expect, it } from "vitest";
import type { UIMessage } from "ai";
import { VoiceThread, voiceNote, voiceContext, forTextChat } from "@/lib/voice-thread";
import { compareLive } from "@/lib/live-comparison";

const scenario = { kind: "credit", principalZar: 50000, termMonths: 36 };
const chat: UIMessage[] = [
  {
    id: "a",
    role: "user",
    parts: [{ type: "text", text: "Compare loans\n\nProfile: private profile" }],
  },
  {
    id: "b",
    role: "assistant",
    parts: [
      {
        type: "tool-calculateCreditOptions",
        toolCallId: "tool",
        state: "output-available",
        input: {},
        output: {
          inputs: {
            principalZar: 50000,
            termMonths: 36,
            monthlyBudgetZar: 4000,
            secret: "unrelated",
          },
          quotes: ["private output"],
        },
      },
    ],
  },
];
it("passes only supported comparison fields and visible text, excluding stopped turns", () => {
  const context = voiceContext(chat);
  expect(context).toEqual({
    comparison: { ...scenario, budgetZar: 4000 },
    recent: [{ role: "user", text: "Compare loans" }],
  });
  expect(voiceContext(chat, new Set(["b"]))).toBeUndefined();
  expect(voiceContext([])).toBeUndefined();
});
it("keeps successive voice and touch results in order and sends only compact inputs to text chat", () => {
  const thread = new VoiceThread();
  thread.input("1", "Which");
  thread.input("1", "Which loan?");
  thread.record(compareLive(scenario));
  thread.output("2", "First");
  thread.output("2", " fee");
  thread.finish(true);
  thread.input("3", "Change the term");
  thread.record(compareLive({ ...scenario, termMonths: 48 }));
  thread.record(compareLive({ ...scenario, termMonths: 24 }), true);
  const turns = thread.messages();
  expect(turns.map((m) => m.role)).toEqual([
    "user",
    "assistant",
    "user",
    "assistant",
    "user",
    "assistant",
  ]);
  expect(turns[0].parts[0]).toMatchObject({ text: "Which loan?" });
  expect(turns[1].parts[0]).toMatchObject({ text: "First fee" });
  expect(voiceNote(turns[1])?.interrupted).toBe(true);
  expect(voiceContext([...chat, ...turns])?.comparison).toEqual({ ...scenario, termMonths: 24 });
  const payload = JSON.stringify(turns.map(forTextChat));
  expect(payload).not.toContain("balanceTrend");
  expect(payload).toContain("termMonths");
  expect(payload).toContain("interrupted");
});
it("keeps late caption fragments on their original turn and drops aborted requests", () => {
  const thread = new VoiceThread();
  thread.input("u", "My first question");
  thread.output("a", "Answer");
  const firstIds = thread.messages().map((m) => m.id);
  thread.finish();
  thread.input("u2", "Follow-up");
  thread.output("a", " continued");
  thread.record({ error: "Cancelled" });
  const next = thread.messages();
  expect(next.slice(0, 2).map((m) => m.id)).toEqual(firstIds);
  expect(next.map((m) => m.parts[0])).toEqual(
    ["My first question", "Answer continued", "Follow-up"].map((text) => ({ type: "text", text })),
  );
});
