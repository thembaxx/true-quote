// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { TurnActivity } from "@/components/TurnActivity";
import type { VerificationReport } from "@/lib/verify/grounding";

afterEach(cleanup);

const runningPart = {
  type: "tool-planMedicalYear",
  toolCallId: "check-1",
  state: "input-available",
  input: { adults: 2, children: 2 },
};
const donePart = {
  ...runningPart,
  state: "output-available",
  output: { options: [{}, {}] },
};
const warningReport: VerificationReport = {
  ok: true,
  figures: 2,
  traced: 2,
  calls: 1,
  errors: [],
  warnings: [
    {
      code: "untraced_caveat",
      severity: "warning",
      element: "root",
      message: "Check the fine print on the scheme page",
    },
  ],
};

it("shows a running call in the present tense without warning styling early", () => {
  render(<TurnActivity parts={[runningPart]} pending verified={false} />);
  const root = document.querySelector("[data-turn-activity]");
  expect(root?.getAttribute("data-activity-state")).toBe("working");
  expect(screen.getByText("Pricing a full year of care")).toBeTruthy();
  expect(
    document.querySelector("[data-turn-activity] > button")?.getAttribute("aria-expanded"),
  ).toBe("false");
});

it("settles to the summary and reveals step input and output", () => {
  render(<TurnActivity parts={[donePart]} verified />);
  const toggle = document.querySelector("[data-turn-activity] > button");
  expect(document.querySelector("[data-turn-activity]")?.getAttribute("data-activity-state")).toBe(
    "settled",
  );
  expect(screen.getByText("Priced a full year of care")).toBeTruthy();
  expect(screen.getByText("1 check")).toBeTruthy();
  expect(toggle?.getAttribute("aria-expanded")).toBe("false");
  fireEvent.click(toggle as HTMLButtonElement);
  fireEvent.click(document.querySelector("[data-turn-step] > button") as HTMLButtonElement);
  expect(screen.getByText("Input")).toBeTruthy();
  expect(screen.getByText("Output")).toBeTruthy();
  expect(screen.getByText("2 plans returned")).toBeTruthy();
  expect(screen.getByText("All figures matched to rate table")).toBeTruthy();
});

it("opens on a warning and keeps the catch visible before figures", () => {
  render(<TurnActivity parts={[donePart]} verified report={warningReport} />);
  expect(
    document.querySelector("[data-turn-activity] > button")?.getAttribute("aria-expanded"),
  ).toBe("true");
  expect(screen.getByText("Check the fine print on the scheme page")).toBeTruthy();
  expect(screen.getByText("Figures checked - see warnings below")).toBeTruthy();
  expect(screen.getByText("1 warning")).toBeTruthy();
});
