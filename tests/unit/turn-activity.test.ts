import { expect, it } from "vitest";
import { readTurnActivity } from "@/lib/turn-activity";

const toolPart = (
  tool: string,
  input: Record<string, unknown>,
  extra: Record<string, unknown> = {},
) => ({
  type: `tool-${tool}`,
  toolCallId: `${tool}-1`,
  state: "input-available",
  input,
  ...extra,
});

it("reads a running call in the present tense with its argument", () => {
  const model = readTurnActivity(
    [toolPart("planMedicalYear", { adults: 2, children: 2, gpVisitsPerYear: 4 })],
    { pending: true },
  );
  expect(model.active).toBe(true);
  expect(model.running?.runningLabel).toBe("Pricing a full year of care");
  expect(model.running?.argument).toBe("2 adults, 2 children · 4 GP visits");
  expect(model.steps[0].status).toBe("running");
  expect(model.summary).toBe("");
});

it("rolls to a past-tense summary with input rows and a short output", () => {
  const model = readTurnActivity([
    toolPart(
      "planMedicalYear",
      { children: 2, adults: 2, gpVisitsPerYear: 4 },
      {
        state: "output-available",
        output: { options: [{}, {}, {}, {}, {}] },
      },
    ),
  ]);
  expect(model.active).toBe(false);
  expect(model.steps[0].status).toBe("done");
  expect(model.steps[0].pastLabel).toBe("Priced a full year of care");
  expect(model.summary).toBe("Priced a full year of care");
  expect(model.steps[0].inputRows.map((row) => row.label)).toEqual([
    "Adults",
    "Children",
    "GP visits a year",
  ]);
  expect(model.steps[0].outputText).toBe("5 plans returned");
  expect(model.failedCount).toBe(0);
});

it("joins several tools into one summary phrase", () => {
  const model = readTurnActivity([
    toolPart(
      "searchMedicalPlans",
      { adults: 1, province: "Gauteng" },
      {
        state: "output-available",
        output: { options: [{}, {}] },
      },
    ),
    toolPart(
      "planMedicalYear",
      { adults: 1 },
      {
        state: "output-available",
        output: { options: [{}] },
      },
    ),
  ]);
  expect(model.summary).toBe("Checked medical aid rates and priced a full year of care");
});

it("names failures in a short word and counts them in the summary", () => {
  const model = readTurnActivity([
    toolPart(
      "searchMedicalPlans",
      { adults: 2 },
      {
        state: "output-error",
        errorText: "429 rate limit",
      },
    ),
    toolPart("planMedicalYear", { adults: 2 }, { state: "output-denied" }),
  ]);
  expect(model.steps.map((step) => step.failure)).toEqual(["rate limited", "denied"]);
  expect(model.failedCount).toBe(2);
  expect(model.summary).toBe("2 checks failed");
});

it("does not leave a call spinning after the turn settles", () => {
  const model = readTurnActivity([toolPart("searchMedicalPlans", { adults: 1 })]);
  expect(model.steps[0].status).toBe("failed");
  expect(model.steps[0].failure).toBe("stopped");
  expect(model.active).toBe(false);
});

it("describes credit inputs in the argument line", () => {
  const model = readTurnActivity(
    [
      toolPart(
        "calculateCreditOptions",
        { principalZar: 50000, termMonths: 36 },
        {
          state: "output-available",
          output: { quotes: [{}, {}, {}] },
        },
      ),
    ],
    { pending: false },
  );
  expect(model.steps[0].argument).toMatch(/^R50[\s\u00a0\u202f]000 · over 36 months$/);
  expect(model.steps[0].outputText).toBe("3 offers returned");
});
